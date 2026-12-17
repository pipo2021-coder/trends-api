import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import Client from '@jsreport/nodejs-client';
import { PageInsightsReport, PageInsightsReportDocument } from './page-insights-report.schema';
import { DailyReportService } from './daily-report.service';
import { GlobalMetricsService } from './global-metrics.service';
import { chartPlatformGrowth, chartForecast, GrowthHistoryPoint } from './page-insights-charts.util';
import { PAGE_INSIGHTS_REPORT_HELPERS, PAGE_INSIGHTS_REPORT_TEMPLATE_HTML } from './page-insights-report-template';
import { NotificationsService } from '../notifications/notifications.service';
import { WhatsAppDestination } from '../reports/reports.service';

// Mismo criterio que ReportsService: 'individual' para pruebas manuales, 'group' para el
// cron automático — leídos de env en vez de hardcodeados (a diferencia de reports.service.ts).

export function chunkArray<T>(arr: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < arr.length; i += size) {
        chunks.push(arr.slice(i, i + size));
    }
    return chunks;
}

const HISTORY_WINDOW_DAYS = 7;
const TOP_LIMIT = 10;
const PAGE_ROWS_PER_PDF_PAGE = 24;

@Injectable()
export class PageInsightsReportsService {
    private jsreportClient: any;

    constructor(
        @InjectModel('PageInsightsReport') private readonly model: Model<PageInsightsReportDocument>,
        private readonly dailyReportService: DailyReportService,
        private readonly globalMetricsService: GlobalMetricsService,
        private readonly configService: ConfigService,
        private readonly notificationsService: NotificationsService,
    ) {
        this.jsreportClient = Client(
            this.configService.get<string>('JSREPORT_URL'),
            this.configService.get<string>('JSREPORT_USERNAME'),
            this.configService.get<string>('JSREPORT_PASSWORD'),
        );
    }

    async buildAndSaveReport(dateStr: string): Promise<PageInsightsReportDocument> {
        const dailyReport = await this.dailyReportService.getByDate(dateStr);
        if (!dailyReport) {
            throw new Error(`No existe DailyReport para ${dateStr} — generarlo primero con generate-daily-report.`);
        }

        const to = new Date(dateStr);
        const from = new Date(to);
        from.setUTCDate(from.getUTCDate() - HISTORY_WINDOW_DAYS);
        const fromStr = from.toISOString().slice(0, 10);

        // dateStr por sí solo (ej. '2026-07-04') parsea como medianoche AL INICIO del día —
        // usarlo como límite superior de topPosts/topPostsByEngagement excluiría todos los
        // posts capturados ese mismo día (la inmensa mayoría). Se usa fin de día explícito
        // solo para esa ventana; el resto del payload sigue usando dateStr tal cual.
        const toEndOfDay = new Date(dateStr);
        toEndOfDay.setUTCHours(23, 59, 59, 999);
        const toEndOfDayStr = toEndOfDay.toISOString();

        const history = await this.globalMetricsService.history(fromStr, dateStr);
        const growthHistory: GrowthHistoryPoint[] = history.map((h: any) => ({ date: h.date, by_platform: h.by_platform }));

        const [
            growthFollowersChart,
            growthViewsChart,
            growthEngagementChart,
            growthPostsChart,
        ] = await Promise.all([
            chartPlatformGrowth(growthHistory, 'followers', 'Seguidores'),
            chartPlatformGrowth(growthHistory, 'impressions', 'Visualizaciones'),
            chartPlatformGrowth(growthHistory, 'engagement_rate', 'Engagement (%)'),
            chartPlatformGrowth(growthHistory, 'posts_count', 'Posts por día'),
        ]);

        const forecast = await this.globalMetricsService.forecast();
        const [forecastFollowersChart, forecastImpressionsChart] = await Promise.all([
            chartForecast(forecast.followers.history, forecast.followers.forecast, 'Seguidores totales'),
            chartForecast(forecast.impressions.history, forecast.impressions.forecast, 'Visualizaciones totales'),
        ]);

        const [topPostsEngagement, topPostsViews, byRegion] = await Promise.all([
            this.globalMetricsService.topPostsByEngagement(fromStr, toEndOfDayStr, String(TOP_LIMIT)),
            this.globalMetricsService.topPosts(fromStr, toEndOfDayStr, String(TOP_LIMIT)),
            this.globalMetricsService.byRegion(),
        ]);

        return this.model.findOneAndUpdate(
            { date: dateStr },
            {
                dailyReportId: (dailyReport as any)._id,
                date: dateStr,
                growthFollowersChart,
                growthViewsChart,
                growthEngagementChart,
                growthPostsChart,
                forecastFollowersChart,
                forecastImpressionsChart,
                topPostsEngagement: JSON.stringify(topPostsEngagement),
                topPostsViews: JSON.stringify(topPostsViews),
                byRegion: JSON.stringify(byRegion),
            },
            { upsert: true, new: true },
        );
    }

    async getLatestReport() {
        return this.model.findOne().sort({ date: -1 }).lean();
    }

    async getReportHistory() {
        return this.model.find().sort({ date: -1 }).select({ date: 1 }).lean();
    }

    async getReport(id: string) {
        return this.model.findById(id).lean();
    }

    parseReport(report: any) {
        return {
            ...report,
            topPostsEngagement: JSON.parse(report.topPostsEngagement),
            topPostsViews: JSON.parse(report.topPostsViews),
            byRegion: JSON.parse(report.byRegion),
        };
    }

    private async findByIdWithDailyReport(id: string) {
        return (this.model.findById(id) as any).populate('dailyReportId').lean();
    }

    private buildPayload(report: any) {
        const parsed = this.parseReport(report);
        const summary = report.dailyReportId.summaryJson;
        const platforms = Object.keys(summary.by_platform);

        const activePagesByPlatform = platforms.map((platform) => {
            const pages = summary.by_page.filter((p: any) => p.platform === platform);
            return { platform, active: pages.filter((p: any) => p.followers.value !== null).length, total: pages.length };
        });

        const withFollowers = summary.by_page.filter((p: any) => p.followers.value !== null);
        const topMovers = [...withFollowers]
            .sort((a: any, b: any) => (b.followers.delta_pct ?? -Infinity) - (a.followers.delta_pct ?? -Infinity))
            .slice(0, 10)
            .map((p: any) => ({ name: p.name, url: p.url, platform: p.platform, followers: p.followers.value, deltaPct: p.followers.delta_pct, trend: p.followers.trend }));

        const topFollowers = [...withFollowers]
            .sort((a: any, b: any) => b.followers.value - a.followers.value)
            .slice(0, 10)
            .map((p: any) => ({ name: p.name, url: p.url, platform: p.platform, followers: p.followers.value, deltaPct: p.followers.delta_pct }));

        const byPageRows = summary.by_page.map((p: any) => ({
            name: p.name,
            url: p.url,
            platform: p.platform,
            followers: p.followers.value,
            deltaPct: p.followers.delta_pct,
            engagementRate: p.engagement_rate.value ?? 0,
            postsCount: p.posts_count.value ?? 0,
        }));

        const byPlatformCards = platforms.map((platform) => ({
            platform,
            followers: summary.by_platform[platform].followers.value,
            deltaPct: summary.by_platform[platform].followers.delta_pct,
            engagementRate: summary.by_platform[platform].engagement_rate.value ?? 0,
            postsCount: summary.by_platform[platform].posts_count.value ?? 0,
        }));

        return {
            date: summary.date,
            generatedAt: new Date().toISOString(),
            global: summary.global,
            activePagesTotal: summary.by_page.length,
            activePagesByPlatform,
            growthFollowersChart: parsed.growthFollowersChart,
            growthViewsChart: parsed.growthViewsChart,
            growthEngagementChart: parsed.growthEngagementChart,
            growthPostsChart: parsed.growthPostsChart,
            forecastFollowersChart: parsed.forecastFollowersChart,
            forecastImpressionsChart: parsed.forecastImpressionsChart,
            topMovers,
            topFollowers,
            topPostsEngagement: parsed.topPostsEngagement,
            topPostsViews: parsed.topPostsViews,
            byPagePaginated: chunkArray(byPageRows, PAGE_ROWS_PER_PDF_PAGE),
            byPageTotal: byPageRows.length,
            byPlatformCards,
            byRegion: parsed.byRegion.map((r: any) => ({
                region: r.region,
                followers: r.followers.value,
                deltaPct: r.followers.delta_pct,
                engagementRate: r.engagement_rate.value ?? 0,
            })),
        };
    }

    async renderReportPdf(reportId: string): Promise<{ buffer: Buffer }> {
        const report = await this.findByIdWithDailyReport(reportId);
        const payload = this.buildPayload(report);

        const rendered = await this.jsreportClient.render({
            template: {
                content: PAGE_INSIGHTS_REPORT_TEMPLATE_HTML,
                helpers: PAGE_INSIGHTS_REPORT_HELPERS,
                engine: 'handlebars',
                recipe: 'chrome-pdf',
                chrome: {
                    printBackground: true,
                    format: 'A4',
                    marginTop: '0',
                    marginBottom: '0',
                    marginLeft: '0',
                    marginRight: '0',
                },
            },
            data: payload,
        });
        const chunks: any[] = [];
        for await (const chunk of rendered) {
            chunks.push(chunk);
        }
        const buffer = Buffer.concat(chunks);
        if (!buffer || buffer.length === 0) {
            throw new Error('El reporte generado está vacío.');
        }
        return { buffer };
    }

    // Mismo criterio que ReportsService.sendReportToWhatsApp: 'individual' para pruebas
    // manuales, 'group' para el cron automático — leídos de env (EVOLUTION_PHONE /
    // EVOLUTION_GROUP2_ID), a diferencia de reports.service.ts que los tiene hardcodeados.
    async sendReportToWhatsApp(reportId: string, destination: WhatsAppDestination) {
        const [{ buffer }, report] = await Promise.all([
            this.renderReportPdf(reportId),
            this.getReport(reportId),
        ]);

        const number = destination === 'group'
            ? this.configService.get<string>('EVOLUTION_GROUP2_ID')!
            : this.configService.get<string>('EVOLUTION_PHONE')!;

        return this.notificationsService.sendMedia(number, {
            fileName: `page-insights-${(report as any).date}.pdf`,
            caption: `Page Insights — reporte diario ${(report as any).date}`,
            media: buffer.toString('base64'),
            mimeType: 'application/pdf',
        });
    }
}
