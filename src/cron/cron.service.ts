import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { ScrapersService } from 'src/scrapers/scrapers.service';
import OpenAI from "openai";
import { GoogleGenAI } from '@google/genai';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { DatasetsService } from 'src/datasets/datasets.service';
import { EmbeddingsService } from 'src/embeddings/embeddings/embeddings.service';
import { TrendsService } from 'src/trends/trends.service';
import { FeelingsService } from 'src/comments/feelings/feelings/feelings.service';
import { CommentsService } from 'src/comments/comments.service';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import axios from 'axios';
import { ReportsService } from 'src/reports/reports.service';
import { NotificationsService } from 'src/notifications/notifications.service';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

// Misma ventana de cache que TiktokController.getDataset (mismo criterio: mismos parámetros,
// mismo scraper, dentro de esta ventana -> reusar el run anterior en vez de pedirle otro
// scrape al microservicio). Evita sobrecargar el scraper cuando se dispara el mismo runByName
// varias veces seguidas para pruebas.
const CACHE_WINDOW_MS = 4 * 60 * 60 * 1000;

@Injectable()
export class CronService {
    private readonly logger = new Logger(CronService.name);
    private readonly jobLogPath = path.join(process.cwd(), 'logs', 'jobs.log');
    private openai;
    private client;
    private googleai;
    constructor(
        @InjectModel('Scraper') private scraperModel: Model<any>,
        private scraperService: ScrapersService,
        private configService: ConfigService,
        private datasetService: DatasetsService,
        private embeddingsService: EmbeddingsService,
        private trendsService: TrendsService,
        private feelingsService: FeelingsService,
        private comentsService: CommentsService,
        private readonly httpService: HttpService,
        private reportsService: ReportsService,
        private notificationsService: NotificationsService

    ) {
        this.openai = new OpenAI({ apiKey: this.configService.get<string>('openai_api_key') });
        this.googleai = new GoogleGenAI({ apiKey: this.configService.get<string>('googleai_api_key') });
        fs.mkdirSync(path.dirname(this.jobLogPath), { recursive: true });
    }

    // Deja rastro de en qué etapa está cada job (cron programado, runByName manual, o
    // manualUpdate) — en consola (vía Logger, ya lo capturan PM2/journal) y en un archivo
    // append-only para poder hacer `tail -f logs/jobs.log` y ver el progreso en vivo.
    private logJob(scraperId: string, stage: string, extra?: any) {
        const line = `[${new Date().toISOString()}] [scraper:${scraperId}] ${stage}${extra !== undefined ? ' — ' + JSON.stringify(extra) : ''}`;
        this.logger.log(line);
        try {
            fs.appendFileSync(this.jobLogPath, line + '\n');
        } catch (e: any) {
            this.logger.error(`No se pudo escribir en ${this.jobLogPath}: ${e.message}`);
        }
    }

    // El cron real solo debe correr en producción — en dev/local, cargar el módulo con
    // ScheduleModule.forRoot() activo (p.ej. `nest start --watch`, o cualquier script que
    // instancie AppModule completo) ya dispara estos jobs como efecto secundario no deseado.
    private isProduction(): boolean {
        return this.configService.get<string>('NODE_ENV') === 'production';
    }

    @Cron('0 8,14 * * 1-4', {
        name: 'scraperUpdateWeekdays',
        timeZone: 'America/La_Paz',
    })
    async scraperUpdateWeekdays() {
        if (!this.isProduction()) {
            this.logger.debug('scraperUpdateWeekdays: NODE_ENV no es production, se omite.');
            return;
        }
        return this.scraperUpdate();
    }

    @Cron('0 14 * * 5,6,0', {
        name: 'scraperUpdateWeekend',
        timeZone: 'America/La_Paz',
    })
    async scraperUpdateWeekend() {
        if (!this.isProduction()) {
            this.logger.debug('scraperUpdateWeekend: NODE_ENV no es production, se omite.');
            return;
        }
        return this.scraperUpdate();
    }

    async scraperUpdate() {
        this.logJob('BATCH', 'CRON programado — inicio', { scheduler: 'scraperUpdate' });
        this.notificationsService.sendMessage('Iniciando proceso en lotes de 3: ' + new Date().toLocaleString());

        const activeScrapers = await this.scraperModel.find({ cronjob: true });
        if (activeScrapers.length === 0) {
            this.logger.warn('No hay scrapers activos.');
            this.logJob('BATCH', 'CRON programado — sin scrapers activos, nada que hacer');
            return;
        }

        const resultsJson: any = [];
        const chunkSize = 3;

        for (let i = 0; i < activeScrapers.length; i += chunkSize) {
            const chunk = activeScrapers.slice(i, i + chunkSize);
            const loteNum = Math.floor(i / chunkSize) + 1;
            this.logJob('BATCH', `Lote ${loteNum}`, { scrapers: chunk.map(s => s.name) });

            const chunkResults = await Promise.all(
                chunk.map(scraper => this.processScraperWithRetry(scraper._id.toString()))
            );

            resultsJson.push(...chunkResults);
        }

        this.logger.log('Proceso finalizado. Resultados de ejecución:');
        console.log(JSON.stringify(resultsJson, null, 2));
        this.logJob('BATCH', 'CRON programado — finalizado', {
            exitosos: resultsJson.filter(r => r.status === 'success').length,
            fallidos: resultsJson.filter(r => r.status === 'error').length,
        });

        this.notificationsService.sendMessage(`Cron finalizado. Exitosos: ${resultsJson.filter(r => r.status === 'success').length}`);

        return resultsJson;
    }
    async manualUpdate() {
        this.logJob('BATCH', 'Disparo manual (manualUpdate) — inicio');
        this.notificationsService.sendMessage('Iniciando proceso paralelo: ' + new Date().toLocaleString());

        const activeScrapers = await this.scraperModel.find({ cronjob: true });
        if (activeScrapers.length === 0) {
            this.logger.warn('No hay scrapers activos.');
            this.logJob('BATCH', 'Disparo manual — sin scrapers activos, nada que hacer');
            return;
        }

        // Ejecutamos todos en paralelo
        const promises = activeScrapers.map(scraper =>
            this.processScraperWithRetry(scraper._id.toString())
        );

        // Variable JSON final con los resultados
        const resultsJson = await Promise.all(promises);

        this.logger.log('Proceso finalizado. Resultados de ejecución:');
        console.log(JSON.stringify(resultsJson, null, 2));
        this.logJob('BATCH', 'Disparo manual — finalizado', {
            exitosos: resultsJson.filter(r => r.status === 'success').length,
            fallidos: resultsJson.filter(r => r.status === 'error').length,
        });

        this.notificationsService.sendMessage(`Cron finalizado. Exitosos: ${resultsJson.filter(r => r.status === 'success').length}`);

        return resultsJson;
    }

    async getDatasetCron(scraper_id: string, _runId?: string) {
        const scraper: any = await this.scraperService.getScraper(scraper_id);
        const scraperApiUrl = this.configService.get<string>('SCRAPER_API_URL')!;

        const body = {
            name:                  scraper.name,
            hashtags:              scraper.hashtags              ?? [],
            searchQueries:         scraper.searchQueries         ?? [],
            searchSection:         scraper.searchSection,
            resultsPerPage:        scraper.resultsPerPage,
            commentsPerPost:       scraper.commentsPerPost        ?? 0,
            excludePinnedPosts:    scraper.excludePinnedPosts     ?? true,
            videoSearchSorting:    scraper.videoSearchSorting,
            videoSearchDateFilter: scraper.videoSearchDateFilter,
            oldestPostDateUnified: scraper.oldestPostDateUnified  ?? null,
            proxyCountryCode:      scraper.proxyCountryCode       ?? null,
        };
        const payloadHash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');

        // Mismos parámetros, mismo scraper, dentro de la ventana de cache -> reusar el run
        // anterior en vez de pedirle otro scrape al microservicio (ver TiktokController.getDataset).
        const hasRecentRun = scraper.lastRunId
            && scraper.lastRunPayloadHash === payloadHash
            && scraper.lastRunAt
            && (Date.now() - new Date(scraper.lastRunAt).getTime()) < CACHE_WINDOW_MS;

        if (hasRecentRun) {
            try {
                const { data: status } = await firstValueFrom(
                    this.httpService.get(`${scraperApiUrl}/tiktok/scrape/status/${scraper.lastRunId}`),
                );
                if (status.status === 'SUCCEEDED') {
                    const { data: page } = await firstValueFrom(
                        this.httpService.get(`${scraperApiUrl}/tiktok/scrape/items/${scraper.lastRunId}`, {
                            params: { offset: 0, limit: 1000 },
                        }),
                    );
                    this.logJob(scraper_id, `Reutilizando run anterior ${scraper.lastRunId} (mismo payload, dentro de la ventana de cache)`);
                    return { items: page.items as any[], runId: scraper.lastRunId };
                }
                if (status.status === 'RUNNING') {
                    this.logJob(scraper_id, `Enganchándose a run ya en curso ${scraper.lastRunId} (mismo payload)`);
                    return this.pollScrapeRun(scraperApiUrl, scraper.lastRunId);
                }
                // FAILED/ABORTED -> sigue abajo y arranca un scrape nuevo
            } catch (error: any) {
                this.logJob(scraper_id, `No se pudo reutilizar el run anterior, se hace scrape nuevo: ${error.message}`);
            }
        }

        const { data: startRes } = await firstValueFrom(
            this.httpService.post(`${scraperApiUrl}/tiktok/scrape/start`, body),
        );
        const runId: string = startRes.run_id;

        // Guardamos el puntero al run apenas arranca (no cuando termina): sobrevive a
        // reintentos/reinicios y deja el cache listo para la próxima llamada.
        this.scraperService.updateScraper(scraper_id, {
            lastRunId: runId,
            lastRunPayloadHash: payloadHash,
            lastRunAt: new Date(),
        }).catch((err: any) => this.logJob(scraper_id, `Error guardando cache del run: ${err.message}`));

        return this.pollScrapeRun(scraperApiUrl, runId);
    }

    private async pollScrapeRun(scraperApiUrl: string, runId: string) {
        const timeoutMs  = 30 * 60 * 1000;  // 30 minutos
        const pollMs     = 10_000;           // pollear cada 10 s
        const deadline   = Date.now() + timeoutMs;

        while (Date.now() < deadline) {
            await new Promise(r => setTimeout(r, pollMs));
            const { data: status } = await firstValueFrom(
                this.httpService.get(`${scraperApiUrl}/tiktok/scrape/status/${runId}`),
            );
            if (status.status === 'SUCCEEDED') {
                const { data: page } = await firstValueFrom(
                    this.httpService.get(`${scraperApiUrl}/tiktok/scrape/items/${runId}`, {
                        params: { offset: 0, limit: 1000 },
                    }),
                );
                return { items: page.items as any[], runId };
            }
            if (status.status === 'FAILED' || status.status === 'ABORTED') {
                throw new Error(`Scraper run ${runId} terminó con ${status.status}: ${status.statusMessage}`);
            }
        }
        throw new Error(`Scraper run ${runId} timeout (30 min)`);
    }
    async processScraperWithRetry(scraperId: string, attempt: number = 1, runId?: string): Promise<any> {
        this.logJob(scraperId, `Intento ${attempt} — inicio`);
        try {
            // 1. Obtener Dataset (pasamos runId si es un reintento)
            this.logJob(scraperId, 'Pidiendo scrape al microservicio (getDatasetCron)');
            const { items: dataset, runId: currentRunId } = await this.getDatasetCron(scraperId, runId);
            this.logJob(scraperId, `Dataset recibido: ${dataset?.length ?? 0} items`, { runId: currentRunId });

            if (!dataset || dataset.length === 0) throw new Error('Dataset vacío');

            // 2. Lógica de fechas
            const d = new Date();
            const epochMedianoche = Math.floor(new Date(d.toLocaleString("en-US", { timeZone: "America/La_Paz" })).setHours(0, 0, 0, 0) / 1000);

            // 3. Procesamiento (Tu lógica original simplificada)
            await this.saveDataset(scraperId, epochMedianoche, dataset);
            this.logJob(scraperId, 'Dataset guardado en Mongo');

            const savedDataset = await this.datasetService.getDataset(scraperId, epochMedianoche);

            const embeddings = await this.generateEmbeddings(savedDataset);
            await this.embeddingsService.saveEmbeddings(embeddings.map(e => ({ ...e, scraper: scraperId, scraperDate: epochMedianoche })));
            this.logJob(scraperId, `Embeddings generados: ${embeddings.length}`);

            const trends = await this.generateTrends(embeddings);
            await this.trendsService.disableTrends(scraperId);
            const savedTrends = await this.saveTrends(trends, epochMedianoche);
            this.logJob(scraperId, `Tendencias generadas: ${savedTrends.length}`);

            for await (const trend of savedTrends) {
                await this.getFeeling(trend._id);
                this.logJob(scraperId, `Sentimiento analizado`, { trendId: trend._id });
            }

            await this.scraperService.updateScraperState(scraperId, "active");
            const report = await this.saveReport(scraperId, epochMedianoche);
            this.logJob(scraperId, 'Reporte guardado', { reportId: report._id });
            await this.sendReport(report._id);
            this.logJob(scraperId, 'Reporte enviado por WhatsApp');

            this.logJob(scraperId, `COMPLETADO exitosamente (intento ${attempt})`);
            return { scraperId, runId: currentRunId, status: 'success', attempts: attempt };

        } catch (error: any) {
            this.logger.error(`Error en scraper ${scraperId} (Intento ${attempt}): ${error.message}`);
            this.logJob(scraperId, `ERROR intento ${attempt}: ${error.message}`);
            if (attempt < 3) {
                await new Promise(resolve => setTimeout(resolve, 5000));
                return this.processScraperWithRetry(scraperId, attempt + 1, runId);
            }
            this.logJob(scraperId, `FALLÓ definitivamente tras ${attempt} intentos`);
            return { scraperId, runId: runId || 'N/A', status: 'error', error: error.message, attempts: attempt };
        }
    }
    // Delegan a los services correspondientes (única fuente de verdad, compartida con los
    // controllers HTTP equivalentes) — antes esta lógica estaba duplicada acá adentro.
    async saveDataset(scraper_id: string, scraperDate, body) {
        const addScraper = this.datasetService.buildDatasetRecords(scraper_id, scraperDate, body);
        if (addScraper.length == 0) {
            return { message: "Muestra Insuficiente" };
        }
        const saveDataset = await this.datasetService.saveDataset(addScraper);

        // Los comentarios vienen embebidos en cada video (video.comments), ya no por
        // commentsDatasetUrl (contrato viejo de Apify que el microservicio ya no expone) —
        // mismo criterio que DatasetsController.saveDataset.
        const commentsToSave = addScraper.flatMap(video =>
            Array.isArray(video.comments)
                ? video.comments.map(comment => ({ ...comment, video_id: video.video_id, videoWebUrl: video.webVideoUrl }))
                : []
        );
        if (commentsToSave.length > 0) {
            await this.comentsService.saveComments(commentsToSave);
        }
        this.logJob(scraper_id, `Comentarios guardados: ${commentsToSave.length}`);

        return saveDataset;
    }
    async generateEmbeddings(body) {
        return this.embeddingsService.generateEmbeddingsFromDatasets(body);
    }
    async generateTrends(body: any) {
        return this.trendsService.generateTrendsFromEmbeddings(body);
    }
    async saveTrends(body: any, createTime) {
        return this.trendsService.saveTrendsWithDate(body, createTime);
    }
    async getFeeling(trendId) {
        return this.feelingsService.analyzeFeelingForTrend(trendId);
    }
    // Delegan a ReportsService (única fuente de verdad, compartida con ReportsController) —
    // antes esta lógica (incluyendo generación de gráficos y prompts de IA) estaba duplicada
    // acá adentro, y había divergido del endpoint HTTP (distinto prompt de analisisWordCloud,
    // reducirQuery faltante acá, distinto destino de WhatsApp).
    async saveReport(scraperId, date) {
        return this.reportsService.buildAndSaveReport(scraperId, date);
    }
    async sendReport(reportId) {
        return this.reportsService.sendReportToWhatsApp(reportId, 'group');
    }
}
