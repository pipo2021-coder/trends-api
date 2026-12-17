import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { TrendsService } from './trends.service';
import { DatasetsService } from 'src/datasets/datasets.service';
import { removeStopwords, spa } from 'stopword';
@Controller('trendsapi/trends')
export class TrendsController {
    constructor(
        private _service: TrendsService,
        private datasetService: DatasetsService
    ) { }

    @Post("saveTrends/:createTime")
    async saveTrends(@Body() body: any, @Param('createTime') createTime) {
        const trends = await this._service.saveTrendsWithDate(body, createTime);
        return trends;
    }
    @Get("getTrends/:scraper/:date")
    async getTrends(@Param('scraper') scraper: any, @Param('date') date: number) {
        const trends = await this._service.getTrends(scraper, date);
        return trends;
    }
    @Get("disableTrends/:scraper/:date")
    async disableTrends(@Param('scraper') scraper: any, @Param('date') date: number) {
        const trends = await this._service.disableTrends(scraper);
        return trends;
    }

    @Post("generateTrends")
    async generateTrends(@Body() body: any) {
        return this._service.generateTrendsFromEmbeddings(body);
    }
    @Get("getTrend/:trendId")
    async getTrend(@Param("trendId") trendId: string) {
        const trend = await this._service.getTrend(trendId);
        return trend;
    }
    @Get("getGeneralData/:scraperId/:date")
    async getGeneralData(@Param("scraperId") scraperId: string, @Param("date") date: number) {
        const datasets = await this.datasetService.getDataset(scraperId, date);
        const hashtagMasUsados = this.obtenerHashtagMasUsado(datasets);
        const metricas = this.calcularMetricasTotales(datasets);
        const wordsCloud = this.wordCloudProcess(datasets);
        const cancionesMasUsadas = this.obtenerCancionesMasUsadas(datasets);
        return { hashtagMasUsados, metricas, wordsCloud, cancionesMasUsadas, total_datasets: datasets.length };
    }
    @Get("getGeneralDataTrend/:scraperId/:date")
    async getGeneralDataTrend(@Param("scraperId") scraperId: string, @Param("date") date: number) {
        const trends = await this._service.getTrends(scraperId, date);
        const result = await Promise.all(trends.map(async (trend) => {
            const trendObject: any = await this._service.getTrend(trend._id);
            const datasets = await this.datasetService.findManyByIds(trendObject.dataset_id);
            return {
                trendId: trend._id,
                analisis: {
                    hashtagMasUsados: this.obtenerHashtagMasUsado(datasets),
                    metricas: this.calcularMetricasTotales(datasets),
                    wordsCloud: this.wordCloudProcess(datasets),
                    cancionesMasUsadas: this.obtenerCancionesMasUsadas(datasets)
                },

            };
        }));
        return result;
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
                // Creamos una clave basada en nombre y autor (normalizada a minúsculas)
                // Esto garantiza que si el nombre y autor coinciden, se cuenten juntos
                const nombreNormalizado = meta.musicName.trim().toLowerCase();
                const autorNormalizado = (meta.musicAuthor || '').trim().toLowerCase();
                const key = `${nombreNormalizado}-${autorNormalizado}`;

                if (!acc[key]) {
                    // Si es la primera vez que vemos esta combinación, guardamos todo el objeto
                    acc[key] = {
                        ...meta,
                        count: 0
                    };
                }

                // Incrementamos el contador para esta clave única
                acc[key].count += 1;
            }

            return acc;
        }, {});

        // Convertimos el objeto a array y ordenamos por los más usados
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


}
