import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import Client from '@jsreport/nodejs-client';
import { Canvas } from 'skia-canvas';
import { removeStopwords, spa } from 'stopword';
import { ScrapersService } from 'src/scrapers/scrapers.service';
import { DatasetsService } from 'src/datasets/datasets.service';
import { TrendsService } from 'src/trends/trends.service';
import { EmbeddingsService } from 'src/embeddings/embeddings/embeddings.service';
import { NotificationsService } from 'src/notifications/notifications.service';
import { REPORT_TEMPLATE_HTML, REPORT_TEMPLATE_HELPERS } from './report-template';
import { cosineSimilarity, centroid } from 'src/common/vector-math';
const cloud = require('d3-cloud');
const echarts = require('echarts');

export type WhatsAppDestination = 'individual' | 'group';

// Destinos actuales del envío de reportes por WhatsApp — el manual (endpoint HTTP) va al
// número individual, el automático (cron) va al grupo. Son distintos a propósito.
const WHATSAPP_NUMBERS: Record<WhatsAppDestination, string> = {
    individual: '59169758738',
    group: '120363408087454240@g.us',
};

@Injectable()
export class ReportsService {
    private openai: OpenAI;
    private jsreportClient;

    constructor(
        @InjectModel("Report") private model: Model<any>,
        private configService: ConfigService,
        private scraperService: ScrapersService,
        private datasetService: DatasetsService,
        private trendsService: TrendsService,
        private embeddingsService: EmbeddingsService,
        private notificationsService: NotificationsService,
    ) {
        this.openai = new OpenAI({ apiKey: this.configService.get<string>('openai_api_key') });
        this.jsreportClient = Client(
            this.configService.get<string>('JSREPORT_URL'),
            this.configService.get<string>('JSREPORT_USERNAME'),
            this.configService.get<string>('JSREPORT_PASSWORD'),
        );
    }

    async saveReport(report) {
        const newReport = await this.model.insertOne(report);
        return newReport;
    }
    async getReport(reportId: string) {
        const report = await this.model.findById(reportId).lean().exec();
        return report;
    }

    // Último reporte guardado para un scraper (el más reciente por createdAt) — para el
    // dashboard, que siempre quiere ver el corte más nuevo sin tener que conocer el reportId.
    async getLatestReportByScraper(scraperId: string) {
        return this.model.findOne({ scraperId }).sort({ createdAt: -1 }).lean().exec();
    }

    // Lista liviana de reportes de un scraper (sin los campos pesados: charts en base64,
    // wordcloud, trends completo) — para un selector de "corte" en el dashboard.
    async getReportHistory(scraperId: string, limit = 30) {
        return this.model
            .find({ scraperId }, { scraperDate: 1, createdAt: 1 })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean()
            .exec();
    }

    // Parsea los campos que se guardan como JSON string (ver buildAndSaveReport) para que el
    // frontend reciba un objeto ya usable, sin tener que hacer JSON.parse por su cuenta. Mismo
    // parseo que renderReportBuffer usa para armar el PDF, pero sin pasar por jsreport — esto es
    // para consumo directo del dashboard (JSON), no para generar el PDF.
    parseReport(reportData: any) {
        if (!reportData) return null;
        return {
            ...reportData,
            scraper: JSON.parse(reportData.scraper),
            metricas: JSON.parse(reportData.metricas),
            hashtags: JSON.parse(reportData.hashtags),
            analisisWordCloud: JSON.parse(reportData.analisisWordCloud),
            trends: JSON.parse(reportData.trends),
        };
    }

    // Arma y guarda el reporte completo de un scraper/fecha: métricas, wordcloud, gráficos,
    // análisis de tendencias y recomendaciones de IA. Único punto de entrada — antes estaba
    // duplicado en ReportsController y CronService (y con un bug de crash en reducirQuery
    // que solo existía en una de las dos copias).
    async buildAndSaveReport(scraperId: string, date: number) {
        const scraper = await this.scraperService.getScraper(scraperId);
        const query = this.reducirQuery(scraper.searchQueries);
        const datasets = await this.datasetService.getDataset(scraperId, date);
        const hashtagMasUsados = this.obtenerHashtagMasUsado(datasets);
        const metricas = this.calcularMetricasTotales(datasets);
        const funnelChart = await this.generateFunnel(metricas);
        const wordsCloud = this.wordCloudProcess(datasets);
        const wordCloudBase64 = await this.generateWordCloudBase64(wordsCloud);
        const analisisWordCloud = await this.analisisWordCloud(wordsCloud);
        const trends = await this.trendsService.getTrends(scraperId, date);
        const metricasTrends = await this.getGeneralDataTrend(scraperId, date);
        const conMetricas = trends.map(trend => {
            const metrica = metricasTrends.find(a => String(a.trendId) === String(trend._id));
            return { ...trend, analisis: metrica?.analisis || null };
        });
        // Reordena por potencial viral real (no por datasets_number como venía) — así la
        // "Señal Nº 01" del reporte final ya es la prioridad recomendada para el equipo.
        const conPotencial = this.calcularPotencialViral(conMetricas);
        // Compara contra el corte anterior de este scraper: NUEVO vs CONTINÚA (con % de cambio
        // en alcance) — para que el equipo sepa si un tema ya venía de antes o recién apareció.
        const resultado = await this.calcularContinuidad(scraperId, date, conPotencial);
        const stackedBarChart = await this.chartStackedBar(resultado);
        const similarityChart = await this.chartSimilarityHeatmap(resultado, scraperId, date);
        const bubbleChart = await this.chartReachEngagementBubble(resultado);
        const recomendaciones = await this.recomendacionesIA(resultado);
        const report = {
            scraper: JSON.stringify(scraper),
            query: JSON.stringify(query),
            hashtags: JSON.stringify(hashtagMasUsados),
            metricas: JSON.stringify(metricas),
            analisisWordCloud: JSON.stringify(analisisWordCloud),
            scraperId,
            scraperDate: date,
            trends: JSON.stringify(resultado),
            recomendaciones,
            wordsCloud: wordCloudBase64,
            generalChart: funnelChart,
            trendsChart: stackedBarChart,
            similarityChart,
            bubbleChart,
        };
        return this.saveReport(report);
    }

    async getGeneralDataTrend(scraperId: string, date: number) {
        const trends = await this.trendsService.getTrends(scraperId, date);
        const result = await Promise.all(trends.map(async (trend) => {
            const trendObject: any = await this.trendsService.getTrend(trend._id);
            const datasets = await this.datasetService.findManyByIds(trendObject.dataset_id);
            return {
                trendId: trend._id,
                analisis: {
                    metricas: this.calcularMetricasTotales(datasets),
                    // Videos reales que forman la señal, para que el equipo de contenido pueda
                    // ir a verlos directamente. Top 6 por alcance, no todos (un cluster puede
                    // tener decenas), más el conteo total para que se sepa que hay más.
                    topVideos: this.obtenerTopVideos(datasets),
                },
            };
        }));
        return result;
    }

    private obtenerTopVideos(datasets: any[], limit = 6) {
        return datasets
            .filter(d => d.webVideoUrl)
            .sort((a, b) => (b.playCount || 0) - (a.playCount || 0))
            .slice(0, limit)
            .map(d => ({
                webVideoUrl: d.webVideoUrl,
                autor: d.authorMeta?.nickName || d.authorMeta?.name || 'Desconocido',
                playCount: d.playCount || 0,
                diggCount: d.diggCount || 0,
            }));
    }

    // Score de "potencial viral" 0-100 por señal, calculado con datos reales (no lo decide la
    // IA): la cantidad de datasets (videos/posts) es el factor DOMINANTE (60%) — un tema cubierto
    // por muchos videos es, por definición, la tendencia más grande y la señal Nº 01 del reporte
    // tiene que ser esa, sin excepción. Alcance total (25%) y engagement (15%) entran como
    // factores secundarios: sirven para desempatar entre señales con cantidad de posts similar y
    // para que el score no sea un conteo plano, pero nunca alcanzan a tapar la diferencia de
    // volumen real. reachPerPost se conserva solo como dato de contexto, no como driver.
    //
    // Iteración anterior: pesaba 100% en alcance/engagement (sin post count) — funcionaba en la
    // mayoría de los casos porque volumen y alcance suelen ir de la mano, pero en un reporte real
    // un tema de 2 posts con engagement inusualmente alto terminó rankeado por encima de uno de 3
    // posts, lo cual no tiene sentido para "qué tema es más grande" (el criterio que de verdad le
    // importa al equipo de contenido). El ORDEN final además se fuerza explícitamente por
    // datasets_number como criterio primario (ver `.sort` abajo) para que esto no vuelva a pasar
    // aunque el score quede reñido.
    calcularPotencialViral(trends: any[]) {
        const engagements = trends.map(t => this.parsePercent(t.analisis?.metricas?.indicadores?.tasaEngagement));
        const totalReach = trends.map(t => t.analisis?.metricas?.resumenTotales?.totalPlayCount || 0);
        const posts = trends.map(t => t.datasets_number || 0);
        const reachPerPost = trends.map(t => {
            const m = t.analisis?.metricas?.resumenTotales;
            return m && m.totalPosts > 0 ? m.totalPlayCount / m.totalPosts : 0;
        });
        const maxEng = Math.max(...engagements, 0.0001);
        const maxReach = Math.max(...totalReach, 1);
        const maxPosts = Math.max(...posts, 1);

        return trends
            .map((t, i) => {
                const postScore = (posts[i] / maxPosts) * 100;
                const engScore = (engagements[i] / maxEng) * 100;
                const reachScore = (totalReach[i] / maxReach) * 100;
                const score = Math.round(postScore * 0.6 + reachScore * 0.25 + engScore * 0.15);
                const label = score >= 66 ? 'ALTA' : score >= 33 ? 'MEDIA' : 'BAJA';
                return {
                    ...t,
                    potencialViral: { score, label, reachPerPost: Math.round(reachPerPost[i]), totalReach: totalReach[i] },
                };
            })
            // Orden final: cantidad de posts primero (el que tiene más datasets va #1, siempre),
            // score como desempate entre señales con la misma cantidad de posts.
            .sort((a, b) => (b.datasets_number || 0) - (a.datasets_number || 0) || b.potencialViral.score - a.potencialViral.score);
    }

    private parsePercent(value: string | undefined | null): number {
        if (!value) return 0;
        const n = parseFloat(String(value).replace('%', ''));
        return isNaN(n) ? 0 : n;
    }

    // Umbral de similitud coseno entre centroides de embeddings para considerar que una señal de
    // hoy es "la misma historia" que una del corte anterior (no exacta por palabra_clave — la IA
    // puede nombrar el mismo hecho distinto de un día a otro). Calibrado con datos reales de esta
    // sesión: pares de temas genuinamente distintos rondan 0.2-0.55 de similitud; cobertura
    // duplicada del mismo hecho por otro medio ronda >0.85. 0.78 da margen sin over-matchear.
    private static readonly UMBRAL_CONTINUIDAD = 0.78;

    // Compara las señales de HOY contra las del corte anterior de este scraper (si existe) y
    // marca cada una como NUEVO o CONTINÚA — con % de cambio en alcance y posts respecto a su
    // versión anterior. El match es por similitud semántica de embeddings (mismo enfoque que
    // TrendsService al reparar microgrupos huérfanos), no por palabra_clave exacta, porque la IA
    // puede titular el mismo hecho real de forma distinta entre corridas.
    private async calcularContinuidad(scraperId: string, date: number, trends: any[]): Promise<any[]> {
        const anterior = await this.trendsService.getTrendsAnteriores(scraperId, date);
        if (!anterior || anterior.trends.length === 0) {
            return trends.map(t => ({ ...t, continuidad: { estado: 'NUEVO' } }));
        }

        const [embeddingsHoy, embeddingsAyer] = await Promise.all([
            this.embeddingsService.getEmbeddings(scraperId, date),
            this.embeddingsService.getEmbeddings(scraperId, anterior.date),
        ]);
        const mapHoy = new Map(embeddingsHoy.map((e: any) => [String(e.dataset_id), e.embedding]));
        const mapAyer = new Map(embeddingsAyer.map((e: any) => [String(e.dataset_id), e.embedding]));

        const centroidesAyer = anterior.trends.map((t: any) => ({
            trend: t,
            centroide: centroid((t.dataset_id || []).map((id: string) => mapAyer.get(String(id))).filter((v: any): v is number[] => !!v)),
        }));

        return Promise.all(trends.map(async (t) => {
            const centroideHoy = centroid((t.dataset_id || []).map((id: string) => mapHoy.get(String(id))).filter((v: any): v is number[] => !!v));
            if (!centroideHoy) return { ...t, continuidad: { estado: 'NUEVO' } };

            let mejor: any = null;
            let mejorSim = -Infinity;
            for (const c of centroidesAyer) {
                if (!c.centroide) continue;
                const sim = cosineSimilarity(centroideHoy, c.centroide);
                if (sim > mejorSim) { mejorSim = sim; mejor = c.trend; }
            }

            if (!mejor || mejorSim < ReportsService.UMBRAL_CONTINUIDAD) {
                return { ...t, continuidad: { estado: 'NUEVO' } };
            }

            const datasetsAnteriores = await this.datasetService.findManyByIds(mejor.dataset_id);
            const metricasAnteriores = this.calcularMetricasTotales(datasetsAnteriores);
            const reachHoy = t.analisis?.metricas?.resumenTotales?.totalPlayCount || 0;
            const reachAyer = metricasAnteriores.resumenTotales?.totalPlayCount || 0;
            const deltaReachPct = reachAyer > 0 ? Math.round(((reachHoy - reachAyer) / reachAyer) * 100) : null;

            const postsHoy = t.datasets_number || 0;
            const postsAyer = mejor.datasets_number || 0;
            const deltaPostsPct = postsAyer > 0 ? Math.round(((postsHoy - postsAyer) / postsAyer) * 100) : null;

            const direccion = deltaReachPct === null ? 'ESTABLE'
                : deltaReachPct > 15 ? 'CRECIENDO'
                    : deltaReachPct < -15 ? 'BAJANDO'
                        : 'ESTABLE';

            return {
                ...t,
                continuidad: {
                    estado: 'CONTINUA',
                    direccion,
                    deltaReachPct,
                    deltaPostsPct,
                    temaAnterior: mejor.tema_principal,
                },
            };
        }));
    }

    // Extrae las palabras comunes entre todas las search queries del scraper (para un subtítulo
    // del reporte). Antes tiraba TypeError si searchQueries estaba vacío o undefined (scrapers
    // que solo usan hashtags, un caso muy común) — reduce() sin valor inicial sobre [] explota.
    reducirQuery(searchQueries: string[]): string {
        if (!Array.isArray(searchQueries) || searchQueries.length === 0) {
            return '';
        }
        const wordsArray = searchQueries.map(q => q.toLowerCase().split(' '));
        const commonWords = wordsArray.reduce((acc, current) => {
            return acc.filter(word => current.includes(word));
        });
        return commonWords.join(' ').toUpperCase();
    }

    obtenerHashtagMasUsado(data: any[]) {
        const totalPosts = data.length;
        const conteoMap = data.reduce((acc: any, item: any) => {
            item.hashtags?.forEach((tag: any) => {
                const nombre = tag.name;
                acc[nombre] = (acc[nombre] || 0) + 1;
            });
            return acc;
        }, {});
        return Object.keys(conteoMap)
            .map(nombre => {
                const count = conteoMap[nombre];
                return {
                    name: nombre,
                    count: count,
                    frecuencia: ((count / totalPosts) * 100).toFixed(2) + '%'
                };
            })
            .sort((a, b) => b.count - a.count);
    }

    obtenerCancionesMasUsadas(data: any[]) {
        const conteoMap = data.reduce((acc: any, item: any) => {
            const meta = item.musicMeta;
            if (meta && meta.musicName) {
                const nombreNormalizado = meta.musicName.trim().toLowerCase();
                const autorNormalizado = (meta.musicAuthor || '').trim().toLowerCase();
                const key = `${nombreNormalizado}-${autorNormalizado}`;
                if (!acc[key]) {
                    acc[key] = { ...meta, count: 0 };
                }
                acc[key].count += 1;
            }
            return acc;
        }, {});
        return Object.values(conteoMap)
            .sort((a: any, b: any) => b.count - a.count);
    }

    calcularMetricasTotales(videos: any[]) {
        const totalPosts = videos.length;
        const totales = videos.reduce((acc, video) => {
            return {
                play: acc.play + (video.playCount || 0),
                share: acc.share + (video.shareCount || 0),
                digg: acc.digg + (video.diggCount || 0),
                comments: acc.comments + (video.commentCount || 0)
            };
        }, { play: 0, share: 0, digg: 0, comments: 0 });
        const promedioPlay = totalPosts > 0 ? totales.play / totalPosts : 0;
        const engagement = totales.play > 0
            ? ((totales.digg + totales.share + totales.comments) / totales.play) * 100
            : 0;
        const factorDifusion = totales.play > 0
            ? (totales.share / totales.play) * 100
            : 0;

        return {
            resumenTotales: {
                totalPlayCount: totales.play,
                totalShareCount: totales.share,
                totalDiggCount: totales.digg,
                totalPosts: totalPosts
            },
            indicadores: {
                promedioPlayPorPost: Math.round(promedioPlay),
                tasaEngagement: engagement.toFixed(2) + '%',
                factorDifusion: factorDifusion.toFixed(3) + '%'
            }
        };
    }

    wordCloudProcess(datasets: any[]) {
        const frequencies = new Map<string, number>();
        const blacklist = ['video', 'tiktok', 'original', 'noticias', 'última', 'hora', 'noticiasdeultimahora'];
        datasets.forEach(data => {
            if (data.hashtags && Array.isArray(data.hashtags)) {
                data.hashtags.forEach(h => {
                    const tag = `#${h.name}`;
                    this.addToMap(frequencies, tag, 3); // Le damos peso 3 por ser un tag explícito
                });
            }
            if (data.text) {
                const plainText = data.text.replace(/#\w+/g, '');
                const tokens = plainText
                    .toLowerCase()
                    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "") // Quitar puntuación
                    .split(/\s+/)
                    .filter(word => word.length > 3);
                const filtered = removeStopwords(tokens, [...spa, ...blacklist]);
                filtered.forEach(word => {
                    this.addToMap(frequencies, word, 1); // Peso 1 por ser mención en texto
                });
            }
        });
        return Array.from(frequencies.entries())
            .map(([text, value]) => ({
                text: text.startsWith('#') ? text.toUpperCase() : this.capitalize(text),
                value: value
            }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 80); // Top 80 palabras
    }

    private addToMap(map: Map<string, number>, key: string, weight: number) {
        const current = map.get(key) || 0;
        map.set(key, current + weight);
    }

    private capitalize(s: string) {
        return s.charAt(0).toUpperCase() + s.slice(1);
    }

    async generateWordCloudBase64(wordsInput: any[]) {
        const width = 500;
        const height = 300;
        const canvas = new Canvas(width, height);
        const ctx = canvas.getContext('2d');

        // Misma paleta del reporte (report-template.ts): tinta, rojo, ámbar, verde, violeta.
        const colors = [
            "#1A1A1A", "#C81E3A", "#B4700A", "#1F6F5C", "#6B3FA0",
            "#55524C", "#C81E3A", "#1F6F5C", "#B4700A", "#1A1A1A",
        ];

        const maxVal = Math.max(...wordsInput.map(d => d.value));
        const minVal = Math.min(...wordsInput.map(d => d.value));

        const words = wordsInput
            .sort((a, b) => b.value - a.value)
            .slice(0, 150)
            .map(d => ({
                text: d.text,
                size: 10 + ((d.value - minVal) / (maxVal - minVal || 1)) * 65
            }));

        return new Promise((resolve, reject) => {
            const layout = cloud()
                .size([width, height])
                // IMPORTANTE: Pasamos una función que devuelva un canvas de Skia real
                // para que d3-cloud pueda medir el texto con ctx.measureText()
                .canvas(() => new Canvas(width, height))
                .words(words)
                .padding(2)
                .rotate(() => 0)
                .font("sans-serif")
                .fontSize(d => d.size)
                .spiral("archimedean")
                .on("end", async (outputWords) => {
                    try {
                        ctx.fillStyle = "#ffffff";
                        ctx.fillRect(0, 0, width, height);
                        ctx.save();
                        ctx.translate(width / 2, height / 2);
                        outputWords.forEach((word) => {
                            ctx.save();
                            ctx.translate(word.x, word.y);
                            ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
                            ctx.font = `bold ${word.size}px sans-serif`;
                            ctx.textAlign = "center";
                            ctx.textBaseline = "middle";
                            ctx.fillText(word.text, 0, 0);
                            ctx.restore();
                        });
                        ctx.restore();
                        const base64 = await canvas.toDataURL("png");
                        resolve(base64);
                    } catch (err) {
                        reject(err);
                    }
                });

            layout.start();
        });
    }

    async generateFunnel(data: any) {
        const width = 249;
        const height = 282;
        const canvas = new Canvas(width, height);
        const chart = echarts.init(canvas);
        const rawData = [
            { value: data.resumenTotales.totalPlayCount, name: 'Alcance' },
            { value: data.resumenTotales.totalDiggCount, name: 'Reacciones' },
            { value: data.resumenTotales.totalShareCount, name: 'Compartidos' },
            { value: data.resumenTotales.totalPosts, name: 'Posts' }
        ];
        const aestheticData = rawData.map((item, index) => ({
            value: 100 - (index * 22),
            name: item.name,
            realValue: item.value
        }));

        const option = {
            backgroundColor: '#ffffff',
            textStyle: { fontFamily: 'DejaVu Sans' },
            color: ['#1A1A1A', '#C81E3A', '#B4700A', '#1F6F5C'],
            series: [{
                type: 'funnel',
                left: '15%',
                right: '15%',
                top: '10%',
                bottom: '10%',
                minSize: '15%',
                maxSize: '100%',
                sort: 'descending',
                gap: 4,
                label: {
                    show: true,
                    position: 'inside',
                    formatter: (params) => {
                        const val = params.data.realValue.toLocaleString();
                        return `{title|${params.name}}\n{value|${val}}`;
                    },
                    rich: {
                        title: { fontSize: 14, fontFamily: 'DejaVu Sans', fontWeight: 'normal', color: '#fff', padding: [0, 0, 5, 0] },
                        value: { fontSize: 20, fontFamily: 'DejaVu Sans', fontWeight: 'bold', color: '#fff' }
                    }
                },
                itemStyle: {
                    borderWidth: 0,
                    shadowBlur: 10,
                    shadowColor: 'rgba(0, 0, 0, 0.1)'
                },
                data: aestheticData
            }]
        };

        chart.setOption(option);
        const base64Str = await canvas.toDataURL('png');
        chart.dispose();
        return base64Str;
    }

    async chartStackedBar(trendsData: any[]) {
        const width = 1500;
        const height = 650;
        const canvas = new Canvas(width, height);
        const chart = echarts.init(canvas);

        const categories = trendsData.map(t => t.palabra_clave.replace(/_/g, ' '));
        const playData = trendsData.map(t => t.analisis.metricas.resumenTotales.totalPlayCount);
        const diggData = trendsData.map(t => t.analisis.metricas.resumenTotales.totalDiggCount);
        const shareData = trendsData.map(t => t.analisis.metricas.resumenTotales.totalShareCount);
        const postData = trendsData.map(t => t.analisis.metricas.resumenTotales.totalPosts);

        const commonLabel = {
            show: true,
            position: 'top',
            distance: 10,
            rotate: 0,
            fontWeight: 'bold',
            fontSize: 12,
            fontFamily: 'DejaVu Sans',
            color: '#444',
            formatter: (p) => p.value.toLocaleString()
        };

        const option = {
            backgroundColor: '#ffffff',
            textStyle: { fontFamily: 'DejaVu Sans' },
            color: ['#1A1A1A', '#C81E3A', '#B4700A', '#1F6F5C'],
            title: {
                text: 'Métricas de Impacto por Tendencia',
                left: 'center',
                top: 20,
                textStyle: { fontSize: 24, fontFamily: 'DejaVu Sans', fontWeight: '800', color: '#1a1a1a' }
            },
            legend: {
                top: 70,
                itemGap: 25,
                textStyle: { fontSize: 14, fontFamily: 'DejaVu Sans', fontWeight: 'bold' }
            },
            grid: { left: '5%', right: '5%', bottom: '15%', top: '22%', containLabel: true },
            xAxis: {
                type: 'category',
                data: categories,
                axisLabel: { fontSize: 13, fontFamily: 'DejaVu Sans', fontWeight: 'bold', interval: 0 },
                axisTick: { show: false }
            },
            yAxis: {
                type: 'log',
                name: 'Cantidad (Escala Log)',
                splitLine: { lineStyle: { type: 'dashed', color: '#ddd' } }
            },
            series: [
                { name: 'Alcance', type: 'bar', data: playData, label: commonLabel },
                { name: 'Reacciones', type: 'bar', data: diggData, label: commonLabel },
                { name: 'Shares', type: 'bar', data: shareData, label: commonLabel },
                { name: 'Posts', type: 'bar', data: postData, label: commonLabel },
            ]
        };

        chart.setOption(option);
        const base64 = await canvas.toDataURL('png');
        chart.dispose();
        return base64;
    }

    // Heatmap de similitud coseno entre los centroides de embeddings de cada señal — permite ver
    // de un vistazo qué tan cerca semánticamente están entre sí (útil para detectar si dos
    // señales en realidad son el mismo fenómeno visto desde otro ángulo, o si son genuinamente
    // independientes). Complementa al gráfico de barras (que compara volumen/alcance) con una
    // vista de "agrupación" real.
    async chartSimilarityHeatmap(trends: any[], scraperId: string, date: number) {
        const width = 700;
        const height = 560;
        const canvas = new Canvas(width, height);
        const chart = echarts.init(canvas);

        const embeddings = await this.embeddingsService.getEmbeddings(scraperId, date);
        const embeddingByDatasetId = new Map<string, number[]>(
            embeddings.map((e: any) => [String(e.dataset_id), e.embedding])
        );

        const categorias = trends.map(t => (t.palabra_clave || t.tema_principal || '').replace(/_/g, ' '));
        const centroides = trends.map(t => {
            const vectores = (t.dataset_id || [])
                .map((id: string) => embeddingByDatasetId.get(String(id)))
                .filter((v: any): v is number[] => !!v);
            return centroid(vectores);
        });

        const data: [number, number, number][] = [];
        for (let i = 0; i < centroides.length; i++) {
            for (let j = 0; j < centroides.length; j++) {
                const a = centroides[i], b = centroides[j];
                const sim = (a && b) ? cosineSimilarity(a, b) : (i === j ? 1 : 0);
                data.push([j, i, Math.round(sim * 100) / 100]);
            }
        }

        const option = {
            backgroundColor: '#ffffff',
            textStyle: { fontFamily: 'DejaVu Sans' },
            title: {
                text: 'Cercanía semántica entre señales',
                left: 'center',
                top: 10,
                textStyle: { fontSize: 16, fontFamily: 'DejaVu Sans', fontWeight: '800', color: '#1a1a1a' }
            },
            grid: { left: '22%', right: '8%', bottom: '24%', top: '20%' },
            xAxis: { type: 'category', data: categorias, splitArea: { show: true }, axisLabel: { fontSize: 9, fontFamily: 'DejaVu Sans', rotate: 30, interval: 0 } },
            yAxis: { type: 'category', data: categorias, splitArea: { show: true }, axisLabel: { fontSize: 9, fontFamily: 'DejaVu Sans' } },
            visualMap: {
                min: 0, max: 1,
                show: false,
                inRange: { color: ['#ffffff', '#6B3FA0'] }
            },
            series: [{
                type: 'heatmap',
                data,
                label: { show: true, fontSize: 9, fontFamily: 'DejaVu Sans', formatter: (p: any) => p.value[2].toFixed(2) },
                itemStyle: { borderWidth: 1, borderColor: '#fff' },
            }]
        };

        chart.setOption(option);
        const base64 = await canvas.toDataURL('png');
        chart.dispose();
        return base64;
    }

    // Vista de cuadrante: engagement (%) vs alcance total, tamaño = cantidad de posts, color =
    // prioridad (potencialViral.label). Complementa al ranking en tabla con una lectura visual
    // rápida de qué señales conviene atacar primero.
    async chartReachEngagementBubble(trendsData: any[]) {
        const width = 700;
        const height = 480;
        const canvas = new Canvas(width, height);
        const chart = echarts.init(canvas);

        const colorByLabel: Record<string, string> = { ALTA: '#1F6F5C', MEDIA: '#B4700A', BAJA: '#C81E3A' };

        const data = trendsData.map(t => {
            const eng = this.parsePercent(t.analisis?.metricas?.indicadores?.tasaEngagement);
            const reach = t.potencialViral?.totalReach || 0;
            const label = t.potencialViral?.label || 'BAJA';
            return {
                name: (t.palabra_clave || t.tema_principal || '').replace(/_/g, ' '),
                value: [eng, reach, t.datasets_number || 1],
                itemStyle: { color: colorByLabel[label] || '#1A1A1A' },
            };
        });

        const option = {
            backgroundColor: '#ffffff',
            textStyle: { fontFamily: 'DejaVu Sans' },
            title: {
                text: 'Engagement vs. alcance por señal',
                left: 'center',
                top: 10,
                textStyle: { fontSize: 16, fontFamily: 'DejaVu Sans', fontWeight: '800', color: '#1a1a1a' }
            },
            grid: { left: '10%', right: '8%', bottom: '14%', top: '20%', containLabel: true },
            xAxis: { type: 'value', name: 'Engagement (%)', nameLocation: 'middle', nameGap: 28, axisLabel: { fontSize: 10, fontFamily: 'DejaVu Sans' } },
            yAxis: { type: 'log', name: 'Alcance total', axisLabel: { fontSize: 10, fontFamily: 'DejaVu Sans', formatter: (v: number) => v.toLocaleString() } },
            series: [{
                type: 'scatter',
                symbolSize: (val: number[]) => Math.max(18, Math.min(60, Math.sqrt(val[2]) * 16)),
                label: { show: true, formatter: (p: any) => p.data.name, position: 'top', fontSize: 9, fontFamily: 'DejaVu Sans', fontWeight: 'bold' },
                data,
            }],
        };

        chart.setOption(option);
        const base64 = await canvas.toDataURL('png');
        chart.dispose();
        return base64;
    }

    // Versión "fase por fase" (la más elaborada de las dos copias que existían) — analiza el
    // wordcloud del reporte y devuelve palabras clave dominantes + temas emergentes.
    async analisisWordCloud(wordCloud: any[]) {
        const prompt = `
                   // SYSTEM
Eres un experto en minería de datos y analista político senior especializado en Bolivia. Tienes conocimiento del contexto sociopolítico, económico y cultural boliviano: instituciones (YPFB, ENTEL, alcaldías, ministerios), departamentos, dinámicas de bloqueos, crisis de combustible, elecciones y movimientos sociales. Tu tarea es sintetizar arrays de WordCloud para detectar narrativas dominantes y crisis emergentes.
Responde exclusivamente en JSON puro. Prohibido: backticks, markdown, texto explicativo, saludos o notas. Si no puedes procesar los datos, devuelve: {"palabras_clave":[],"temas_emergentes":[],"confianza":"BAJA"}.

// USER
Analiza el array de WordCloud adjunto. Cada objeto tiene un "text" (término) y un "value" (peso o frecuencia).

---

FASE 1 - FILTRADO DE RUIDO
Antes de analizar, descarta términos que sean:
- Hashtags genéricos sin contexto: #viral, #fyp, #parati, #trending, #foryou, #Bolivia (solo si aparece sin tema adjunto).
- Palabras funcionales sin carga semántica: "de", "la", "el", "y", "que", "en", "los".
- Cuentas de usuario, menciones o spam.

FASE 2 - PALABRAS CLAVE DOMINANTES
Selecciona los 4 términos con mayor "value" después del filtrado.
Prioriza términos con relevancia geográfica o institucional boliviana (nombres de ciudades, instituciones, eventos conocidos).
Si hay empate en "value", prioriza el término con mayor carga semántica para el contexto boliviano.

FASE 3 - TEMAS EMERGENTES
Identifica exactamente 5 temas agrupando términos de valor medio-bajo pero con carga semántica relacionada.
Reglas de agrupación:
- Un tema debe estar respaldado por al menos 3 términos del wordCloud con relación semántica entre sí.
- Si no hay suficientes términos para formar 5 temas, genera solo los que puedas respaldar y registra "confianza": "BAJA".
- Usa tu conocimiento de Bolivia para contextualizar el tema, pero no inventes términos que no estén en los datos.
- El "resumen" debe tener entre 2 y 4 líneas: qué está pasando, quiénes están involucrados y qué impacto social tiene.

FASE 4 - POTENCIAL DE CADA TEMA EMERGENTE
Estos temas todavía son ruido de fondo (no llegaron a formar un cluster propio en el análisis principal de tendencias), pero pueden estar gestando algo. Para cada tema, asigna "potencial":
- "ALTA": el conjunto de términos sugiere una narrativa en crecimiento con múltiples ángulos posibles (varios actores, ubicaciones o hechos concretos ya detectables).
- "MEDIA": hay señal pero todavía es genérica o depende de pocos términos.
- "BAJA": es ruido probable, mención aislada o sin desarrollo claro.
Esto es una estimación cualitativa tuya (no hay métricas numéricas de alcance por tema emergente) — sé conservador, no la infles.

FASE 5 - CONFIANZA DEL ANÁLISIS
Evalúa la calidad del wordCloud:
- "ALTA": más de 30 términos válidos, temas claramente identificables.
- "MEDIA": entre 15 y 30 términos válidos o temas parcialmente definidos.
- "BAJA": menos de 15 términos válidos, demasiado ruido o datos insuficientes para 5 temas.

---

FORMATO DE SALIDA ESTRICTO:
{
  "palabras_clave": ["Termino1", "Termino2", "Termino3", "Termino4"],
  "temas_emergentes": [
    {
      "titulo": "Nombre concreto del tema en maximo 6 palabras",
      "resumen": "Descripcion de 2 a 4 lineas: que ocurre, quienes participan y que impacto social tiene segun los terminos del wordCloud.",
      "potencial": "ALTA | MEDIA | BAJA"
    }
  ],
  "confianza": "ALTA | MEDIA | BAJA"
}

DATOS: ${JSON.stringify(wordCloud)}
               `;

        const response = await this.openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
                { role: 'system', content: 'Eres un analista Psicosocial experto en comportamiento digital boliviano.' },
                { role: 'user', content: prompt }
            ],
            temperature: 0.5,
            response_format: { type: 'json_object' }, // JSON garantizado por la API cuando el modelo responde con contenido,
            // pero no evita una negativa en texto plano del moderador de contenido ante términos
            // sensibles (política/violencia/protestas) — frecuentes en el wordcloud boliviano real.
        });
        const rawContent = response.choices[0].message.content!;
        try {
            return JSON.parse(rawContent);
        } catch (e) {
            console.error(`[ReportsService] La IA no devolvió JSON válido para analisisWordCloud (probable rechazo del moderador de contenido). Respuesta cruda: ${rawContent}`);
            return { palabras_clave: [], temas_emergentes: [], confianza: 'BAJA' };
        }
    }

    // Genera un brief de producción de contenido en HTML por cada trend (no es JSON — el
    // prompt pide HTML explícitamente).
    async recomendacionesIA(trends: any[]) {
        const prompt = `Eres el Director Creativo de contenido viral para redes sociales en Bolivia. El array de trends ya viene ORDENADO de mayor a menor potencial viral (campo "potencialViral", calculado con datos reales de alcance y engagement — NO lo recalcules ni lo cuestiones, es el dato de mayor autoridad de todo el análisis). Tu tarea principal es que el equipo de contenido y difusión sepa, de un vistazo, en qué temas enfocarse primero y por qué, y recién después cómo producir cada uno.

Para cada trend, en el MISMO ORDEN en que aparecen en el array, genera un bloque HTML independiente.

REGLA DE ORO: el campo "potencialViral.label" (ALTA/MEDIA/BAJA) es el semáforo — úsalo tal cual, no inventes uno propio. El orden del array (y el score) prioriza principalmente "datasets_number" (cantidad de publicaciones): a más volumen, más grande es la tendencia — úsalo como justificación principal (ej. "este tema acumuló X publicaciones, el volumen más alto de este corte"). "potencialViral.totalReach" y "reachPerPost" son datos de contexto secundarios (cuánto alcanza en total y en promedio por publicación), no el motivo principal de la prioridad.

CONTINUIDAD (campo "continuidad"): indica si el tema es nuevo o viene del corte anterior. Si "continuidad.estado" es "CONTINUA", usá "continuidad.direccion" (CRECIENDO/BAJANDO/ESTABLE) y "continuidad.deltaReachPct" como argumento adicional de prioridad — un tema CRECIENDO merece más urgencia que uno ESTABLE aunque tengan el mismo score (ej. "este tema viene del corte anterior y creció X% en alcance, hay que aprovechar el impulso antes de que baje"). Si está BAJANDO, sugerí cerrar el ciclo de contenido en vez de invertir más. Si "estado" es "NUEVO", mencionalo como tal (primera aparición, sin comparación posible).

REGLAS DE PRODUCCIÓN SEGÚN SENTIMIENTO:
- ENOJADO o SARCASTICO: Persona real en la calle o en el lugar del problema, hablando directo a cámara sin libreto aparente. Tono de denuncia ciudadana, no institucional. Evita sets limpios o fondos corporativos.
- PREOCUPADO: Formato explicativo. Voz en off con imágenes del lugar o infografía animada simple. Primera línea debe responder "qué está pasando y por qué importa".
- NEUTRAL o INFORMATIVO: Texto en pantalla con narración corta. Persona explicando en locación relacionada al tema.
- MUY_POSITIVO o POSITIVO: Persona celebrando o reaccionando en sitio. Música trending, corte rápido, primer plano emocional.
- HUMOR: Audio trending de TikTok, formato meme o dueto. Corte de 7 a 15 segundos máximo.

REGLAS DE FORMATO POR PLATAFORMA:
- TikTok: Hook en los primeros 3 segundos, subtítulos en pantalla, ritmo rápido, duración 15 a 60 segundos.
- Instagram Reels: Estética visual cuidada, primer plano, música reconocible, máximo 30 segundos.
- Facebook: Video explicativo de 1 a 2 minutos, narrativa completa, subtítulos obligatorios, compartible en grupos.
- La plataforma principal la decide "potencialViral.label": ALTA → TikTok primero, producción urgente. MEDIA → adaptar a las 3 plataformas. BAJA → solo Facebook, formato explicativo de bajo costo.

REGLAS CRÍTICAS:
- No uses datos inventados. Justifica cada decisión con potencialViral, tasaEngagement, totalPlayCount o feeling del trend.
- Si falta algún dato, adáptate a lo disponible sin inventar valores.
- No repitas la misma propuesta de producción para trends distintos.
- Prohibido lenguaje institucional, saludos o explicaciones fuera del HTML.

ETIQUETAS PERMITIDAS: Solo h3, p, ul, li, strong. No uses otras etiquetas.
RESTRICCIÓN DE FORMATO: Una sola línea continua, sin saltos de línea ni espacios entre etiquetas, sin emojis ni comillas tipográficas, sin etiquetas html, head o body.

ESTRUCTURA POR TREND (una por cada objeto del array, en el mismo orden):

<h3>[tema_principal] - Prioridad [potencialViral.label]</h3>
<p><strong>Por qué priorizarlo:</strong> [1-2 líneas citando datasets_number (cantidad de publicaciones, el motivo principal), y de forma secundaria potencialViral.totalReach, tasaEngagement o continuidad si aportan — el motivo data-driven de por qué este tema conviene o no conviene atacar primero]</p>
<p><strong>Plataforma principal:</strong> [TikTok/Facebook/Instagram] - Justificacion breve con metricas</p>
<p><strong>Brief de produccion:</strong> [Quien aparece: perfil de persona, no actor, ej. conductor, vecino, comerciante. Locacion exacta o tipo de fondo: calle, mercado, tranca, oficina, etc. Encuadre: primer plano, plano medio, plano general. Iluminacion: natural/artificial. Duracion recomendada.]</p>
<p><strong>Hook de apertura 3 a 5 segundos:</strong> [Frase literal que abre el video, dicha por la persona o en texto en pantalla. Debe generar tension, curiosidad o identificacion inmediata. Alineada al feeling del trend]</p>
<p><strong>Desarrollo del contenido:</strong> [Que dice o hace la persona durante el video. Incluye transiciones, textos en pantalla sugeridos y momento del CTA si aplica. Maximo 4 lineas.]</p>
<p><strong>Adaptaciones por plataforma:</strong></p>
<ul><li><strong>TikTok:</strong> [Ajuste especifico de duracion, audio o formato]</li><li><strong>Instagram:</strong> [Ajuste de estética o encuadre]</li><li><strong>Facebook:</strong> [Ajuste de duracion o narrativa para comunidades y grupos]</li></ul>
<p><strong>Que evitar:</strong> [1 o 2 cosas concretas que destruirian el alcance dado el feeling y el tema]</p>

DATOS A ANALIZAR (ya ordenados por prioridad): ${JSON.stringify(trends)}`;

        const response = await this.openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
                { role: 'system', content: 'Eres un analista Psicosocial experto en comportamiento digital boliviano.' },
                { role: 'user', content: prompt }
            ],
            temperature: 0.5,
        });
        return response.choices[0].message.content;
    }

    // Renderiza el reporte a través de jsreport (recipe chrome-pdf) y devuelve el buffer PDF
    // más los datos ya parseados. Único punto de entrada — antes esta lógica estaba duplicada
    // (idéntica) entre generateReport y sendReport, y de nuevo entre ReportsController y CronService.
    //
    // El template se manda inline (content + helpers) en vez de referenciar un shortid guardado
    // en el servidor jsreport: así queda versionado en este repo, sin depender de permisos de
    // escritura sobre el servidor compartido (ver report-template.ts).
    private async renderReportBuffer(reportId: string): Promise<{ buffer: Buffer; cleanJson: any; reportData: any }> {
        const reportData = await this.getReport(reportId);
        const cleanJson = this.parseReport(reportData);
        const report = await this.jsreportClient.render({
            template: {
                content: REPORT_TEMPLATE_HTML,
                helpers: REPORT_TEMPLATE_HELPERS,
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
            data: cleanJson,
        });
        const chunks: any[] = [];
        for await (const chunk of report) {
            chunks.push(chunk);
        }
        const buffer = Buffer.concat(chunks);
        if (!buffer || buffer.length === 0) {
            throw new Error('El reporte generado está vacío.');
        }
        return { buffer, cleanJson, reportData };
    }

    async renderReportPdf(reportId: string): Promise<{ buffer: Buffer; reportData: any }> {
        const { buffer, reportData } = await this.renderReportBuffer(reportId);
        return { buffer, reportData };
    }

    // destination: 'individual' (disparo manual) o 'group' (disparo automático del cron) —
    // son canales distintos a propósito, no un descuido.
    async sendReportToWhatsApp(reportId: string, destination: WhatsAppDestination) {
        const { buffer, cleanJson, reportData } = await this.renderReportBuffer(reportId);
        const base64File = buffer.toString('base64');
        const fechaCorta = new Date(reportData.createdAt).toLocaleString('es-BO', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        });
        return this.notificationsService.sendMedia(WHATSAPP_NUMBERS[destination], {
            fileName: `...${reportData._id.toString().slice(-5)}.pdf`,
            caption: `Reporte generado: ${cleanJson.scraper.name} - ${fechaCorta}`,
            media: base64File,
            mimeType: 'application/pdf',
        });
    }
}
