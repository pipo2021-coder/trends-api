import { Controller, Get, Param } from '@nestjs/common';
import { ApifyClient } from 'apify-client';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as http from 'http';
import * as crypto from 'crypto';

const CACHE_WINDOW_MS = 4 * 60 * 60 * 1000; // 6 horas
import { ConfigService } from '@nestjs/config';
import { ScrapersService } from '../scrapers.service';
import { Gateway } from '../../gateway';

@Controller('trendsapi/tiktok')
export class TiktokController {
    private client;
    // Sin keep-alive: evita ECONNRESET cuando el polling reusa una conexión que el server (uvicorn, timeout-keep-alive=5s por defecto) ya cerró
    private readonly noKeepAliveAgent = new http.Agent({ keepAlive: false });

    constructor(
        private configService: ConfigService,
        private _scrapersService: ScrapersService,
        private readonly GatewayService: Gateway,
        private readonly httpService: HttpService,
    ) {
        this.client = new ApifyClient({
            token: this.configService.get<string>('apify_api_key'),
        });
    }

    // Traduce el documento Mongo del scraper al body que espera el microservicio Python (TikTokScrapeRequest)
    private buildScrapeRequest(scraper: any) {
        return {
            name: scraper.name,
            hashtags: scraper.hashtags,
            searchQueries: scraper.searchQueries,
            searchSection: scraper.searchSection,
            resultsPerPage: scraper.resultsPerPage,
            commentsPerPost: scraper.commentsPerPost,
            maxRepliesPerComment: scraper.maxRepliesPerComment,
            excludePinnedPosts: scraper.excludePinnedPosts,
            minLikes: scraper.minLikes ?? 0,
            maxVideosPerAuthor: scraper.maxVideosPerAuthor ?? 3,
            videoSearchSorting: scraper.videoSearchSorting,
            videoSearchDateFilter: scraper.videoSearchDateFilter,
            oldestPostDateUnified: scraper.oldestPostDateUnified,
            proxyCountryCode: scraper.proxyCountryCode,
            // searchDatePosted, searchSorting y maxProfilesPerQuery no tienen equivalente en el microservicio Python, se omiten
            // scrapeRelatedVideos y shouldDownload* no están implementados en el microservicio Python, se omiten
        };
    }

    private hashScrapeRequest(payload: any): string {
        return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    }

    // Pollea un run existente (nuevo o ya en curso) hasta que termine, emitiendo status/datasets por WebSocket.
    private pollRun(scraperApiUrl: string, runId: string) {
        let offset = 0;
        let consecutiveErrors = 0;
        const MAX_CONSECUTIVE_ERRORS = 60; // ~5min de fallos seguidos antes de dar por muerto el run — el scraping sigue corriendo del lado Python aunque el polling falle, así que conviene ser tolerante

        const interval = setInterval(async () => {
            try {
                const { data: runStatus } = await firstValueFrom(
                    this.httpService.get(`${scraperApiUrl}/tiktok/scrape/status/${runId}`, {
                        httpAgent: this.noKeepAliveAgent,
                    }),
                );
                consecutiveErrors = 0;
                runStatus.statusMessageTranslated = await this.translateStatus(runStatus.statusMessage);
                this.GatewayService.emitRunStatus(runStatus);

                const { data: itemsPage } = await firstValueFrom(
                    this.httpService.get(`${scraperApiUrl}/tiktok/scrape/items/${runId}`, {
                        params: { offset, limit: 100 },
                        httpAgent: this.noKeepAliveAgent,
                    }),
                );
                if (itemsPage.items.length > 0) {
                    this.GatewayService.emitDatasets(itemsPage.items);
                    offset += itemsPage.items.length;
                }

                if (runStatus.status == 'SUCCEEDED') {
                    clearInterval(interval);
                    console.log('Scraping finalizado.');
                }
                if (runStatus.status == 'ABORTED' || runStatus.status == 'FAILED') {
                    clearInterval(interval);
                    console.log('Scraping abortado o fallido.');
                }
            } catch (error: any) {
                consecutiveErrors++;
                console.error(`Error polleando el microservicio de scraping (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}):`, error.message);
                if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
                    clearInterval(interval);
                    this.GatewayService.emitRunStatus({
                        run_id: runId,
                        status: 'FAILED',
                        statusMessage: 'Error de conexión con el microservicio de scraping',
                    });
                }
            }
        }, 5000);
    }

    @Get("getDataset/:scraper_id")
    async getDataset(@Param('scraper_id') scraper_id: string) {
        const scraper = await this._scrapersService.getScraper(scraper_id);
        const scraperApiUrl = this.configService.get<string>('SCRAPER_API_URL')!;
        const scrapeRequest = this.buildScrapeRequest(scraper);
        const payloadHash = this.hashScrapeRequest(scrapeRequest);

        const hasRecentRun = scraper.lastRunId
            && scraper.lastRunPayloadHash === payloadHash
            && scraper.lastRunAt
            && (Date.now() - new Date(scraper.lastRunAt).getTime()) < CACHE_WINDOW_MS;

        if (hasRecentRun) {
            try {
                const { data: runStatus } = await firstValueFrom(
                    this.httpService.get(`${scraperApiUrl}/tiktok/scrape/status/${scraper.lastRunId}`, {
                        httpAgent: this.noKeepAliveAgent,
                    }),
                );

                if (runStatus.status === 'SUCCEEDED') {
                    const { data: itemsPage } = await firstValueFrom(
                        this.httpService.get(`${scraperApiUrl}/tiktok/scrape/items/${scraper.lastRunId}`, {
                            params: { offset: 0, limit: 100000 },
                            httpAgent: this.noKeepAliveAgent,
                        }),
                    );
                    console.log(`getDataset: reutilizando run ${scraper.lastRunId} (mismo payload, dentro de la ventana de cache)`);
                    this.GatewayService.emitRunStatus({
                        run_id: scraper.lastRunId,
                        status: 'CACHED', // distinto de SUCCEEDED: el front lo usa para saber que el dataset ya estaba disponible, sin esperar un scrape
                        statusMessage: 'Resultado reutilizado: ya se scrapeó con estos mismos parámetros recientemente',
                        statusMessageTranslated: 'Resultado reutilizado: ya se scrapeó con estos mismos parámetros recientemente',
                        total_count: itemsPage.total,
                    });
                    this.GatewayService.emitDatasets(itemsPage.items);
                    return;
                }

                if (runStatus.status === 'RUNNING') {
                    console.log(`getDataset: ya hay un scrape en curso (${scraper.lastRunId}) con el mismo payload, me engancho a ese en vez de arrancar otro`);
                    this.pollRun(scraperApiUrl, scraper.lastRunId);
                    return;
                }
                // FAILED/ABORTED -> sigue abajo y arranca un scrape nuevo
            } catch (error: any) {
                console.error('No se pudo reutilizar el run anterior, se hace scraping nuevo:', error.message);
                // sigue con el flujo normal de abajo
            }
        }

        const { data: startResponse } = await firstValueFrom(
            this.httpService.post(`${scraperApiUrl}/tiktok/scrape/start`, scrapeRequest, {
                httpAgent: this.noKeepAliveAgent,
            }),
        );
        const { run_id: runId } = startResponse;

        // Guardamos el puntero al run apenas arranca (no cuando termina): así el cache sobrevive
        // aunque Nest se reinicie (hot-reload) o el polling se corte antes de ver el SUCCEEDED.
        this._scrapersService.updateScraper(scraper_id, {
            lastRunId: runId,
            lastRunPayloadHash: payloadHash,
            lastRunAt: new Date(),
        }).catch((err: any) => console.error('Error guardando cache del run:', err.message));

        this.pollRun(scraperApiUrl, runId);
    }

    @Get("cancelRun/:runId")
    async cancelRun(@Param('runId') runId: string) {
        const runStatus = await this.client.run(runId).abort();
        return runStatus;
    }
    translateStatus(text: string): string {
        if (!text) return text;

        const dictionary: { [key: string]: string } = {
            'Crawled': 'Analizadas',
            'pages': 'páginas',
            'failed requests': 'solicitudes fallidas',
            'desired concurrency': 'concurrencia deseada',
            'Starting the crawler': '🚀 Iniciando el analisis',
            // --- ESTADOS DE SCRAPING ---
            'Scraped': 'Extraídos',
            'new comments': 'comentarios nuevos',
            'posts for top-level comments': 'publicaciones para comentarios principales',
            'Total comments scraped': 'Total de comentarios extraídos',
            'Post scraped successfully': 'Publicación extraída con éxito',
            'Starting the post scrape': 'Iniciando extracción de la publicación',
            'Starting the comments scrape': 'Iniciando extracción de comentarios',
            'No more videos to scrape': 'No hay más videos para extraer',
            'No more top-level comments to scrape': 'Sin más comentarios principales por extraer',
            'Scraped (\\d+) videos \\(page #(\\d+)\\)': 'Extraídos $1 videos (página $2)',

            // --- ERRORES Y ADVERTENCIAS ---
            'Failed to query for author stats for user': 'Error al consultar estadísticas del autor',
            'Failed to parse TikTok response': 'Error al procesar respuesta de TikTok',
            'Unexpected end of JSON input': 'Final inesperado de datos JSON',
            'requestHandler timed out after 60 seconds': 'Tiempo de espera agotado (60 seg)',
            'Reclaiming failed request back to the list': 'Reintentando solicitud fallida',
            'Failed to send API request with exit code': 'Error de conexión con la API',

            // --- MÉTRICAS DE SISTEMA ---
            'requestsFinishedPerMinute': 'Solicitudes terminadas por minuto',
            'requestsFailedPerMinute': 'Solicitudes fallidas por minuto',
            'crawlerRuntimeMillis': 'Tiempo de ejecución (ms)',
            'currentConcurrency': 'Concurrencia actual',
            'desiredConcurrency': 'Concurrencia deseada',
            'isSystemIdle': 'Sistema inactivo',

            // --- GENERALES ---
            'INFO': 'ℹ️ INFO',
            'WARN': '⚠️ AVISO',
            'ERROR': '🚨 ERROR'
        };

        let translatedText = text;

        const sortedKeys = Object.keys(dictionary).sort((a, b) => b.length - a.length);

        sortedKeys.forEach(key => {
            const regex = new RegExp(key, 'gi');
            translatedText = translatedText.replace(regex, dictionary[key]);
        });

        return translatedText;
    }
}
