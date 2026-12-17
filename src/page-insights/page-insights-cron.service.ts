import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { CollectorService } from './collector.service';
import { DailyReportService } from './daily-report.service';
import { PageInsightsReportsService } from './page-insights-reports.service';

@Injectable()
export class PageInsightsCronService {
    private readonly logger = new Logger(PageInsightsCronService.name);
    private readonly jobLogPath = path.join(process.cwd(), 'logs', 'jobs.log');

    constructor(
        private readonly configService: ConfigService,
        private readonly collectorService: CollectorService,
        private readonly dailyReportService: DailyReportService,
        private readonly reportsService: PageInsightsReportsService,
    ) {
        fs.mkdirSync(path.dirname(this.jobLogPath), { recursive: true });
    }

    private logJob(stage: string, extra?: any) {
        const line = `[${new Date().toISOString()}] [page-insights] ${stage}${extra !== undefined ? ' — ' + JSON.stringify(extra) : ''}`;
        this.logger.log(line);
        try {
            fs.appendFileSync(this.jobLogPath, line + '\n');
        } catch (e: any) {
            this.logger.error(`No se pudo escribir en ${this.jobLogPath}: ${e.message}`);
        }
    }

    // Mismo criterio que CronService.isProduction() — el cron real solo debe correr en
    // producción, no como efecto secundario de cargar AppModule completo en dev/local.
    private isProduction(): boolean {
        return this.configService.get<string>('NODE_ENV') === 'production';
    }

    // El scraping real de TikTok tarda ~30-60 min (Playwright, no API) — arrancar a las 20:00
    // deja margen para que el reporte salga por WhatsApp alrededor de las 21:00.
    @Cron('0 20 * * *', {
        name: 'pageInsightsDailyReport',
        timeZone: 'America/La_Paz',
    })
    async runDailyReport() {
        if (!this.isProduction()) {
            this.logger.debug('runDailyReport: NODE_ENV no es production, se omite.');
            return;
        }
        return this.generateAndSendDailyReport();
    }

    async generateAndSendDailyReport() {
        const dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date());
        this.logJob('CRON diario — inicio', { date: dateStr });

        try {
            const [facebook, instagram, tiktok] = await Promise.all([
                this.collectorService.collectDailyFacebook(),
                this.collectorService.collectDailyInstagram(),
                this.collectorService.collectDailyTikTok(),
            ]);
            this.logJob('Recolección finalizada', { facebook, instagram, tiktok });

            await this.dailyReportService.generateForDate(dateStr);
            this.logJob('DailyReport generado');

            const report = await this.reportsService.buildAndSaveReport(dateStr);
            this.logJob('PageInsightsReport generado', { reportId: (report as any)._id.toString() });

            await this.reportsService.sendReportToWhatsApp((report as any)._id.toString(), 'group');
            this.logJob('Reporte enviado por WhatsApp');

            this.logJob('CRON diario — completado');
            return { date: dateStr, facebook, instagram, tiktok };
        } catch (error: any) {
            this.logger.error(`CRON diario de page-insights falló: ${error.message}`);
            this.logJob('CRON diario — ERROR', { error: error.message });
            throw error;
        }
    }
}
