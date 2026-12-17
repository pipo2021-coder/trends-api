import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
@Injectable()
export class EmbeddingsService {
    private qdrantClient;
    private openai: OpenAI;
    constructor(
        @InjectModel("Embedding") private model: Model<any>,
        private configService: ConfigService
    ) {
        this.openai = new OpenAI({ apiKey: this.configService.get<string>('openai_api_key') });
    }

    // Genera embeddings para un lote de datasets. Único punto de entrada — antes estaba
    // duplicado en EmbeddingsController y CronService. Acepta tanto documentos Mongoose
    // (con virtual .id, usados internamente por el cron) como objetos JSON planos de HTTP (._id).
    async generateEmbeddingsFromDatasets(items: any[]) {
        const cleanText = await this.clearText(items);
        const inputs = cleanText.map(d => d.cleanText);
        const vectors = await this.openai.embeddings.create({
            model: "text-embedding-3-small",
            input: inputs,
            encoding_format: "float",
        });
        return cleanText.map((original, index) => ({
            dataset_id: original.id ?? original._id,
            description: original.cleanText,
            createTime: original.createTime,
            scraper: original.scraper,
            embedding: vectors.data[index].embedding,
        }));
    }
    async clearText(items) {
        const dataset = await items
            .map(item => {
                if (!item.text) return null;

                item.cleanText = item.text
                    // 1. Quitar Hashtags (ej: #bolivia -> '')
                    .replace(/#\w+/g, '')
                    // 2. Quitar Emojis y caracteres especiales de Unicode
                    .replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF])/g, '')
                    // 3. Quitar espacios múltiples y saltos de línea
                    .replace(/\s+/g, ' ')
                    .trim();

                return item
            })
            // 4. Filtrar textos casi vacíos o de una sola palabra tras la limpieza (ej. "Holi",
            // "lg cami_scc") — no aportan señal semántica propia y en el clustering (DBSCAN)
            // actúan de puente genérico entre temas que no tienen nada que ver entre sí, mezclando
            // clusters reales (ver ejemplo: contenido spam con #lapaz_bolivia uniendo "fiesta en
            // San Pedro" con "reventa de combustible"). Se guardan igual en el dataset (no se
            // pierden de los totales del reporte), solo quedan afuera del embedding/clustering.
            .filter(item => item !== null && item.cleanText.length >= 20);

        return dataset;
    }
    async saveEmbeddings(embeddings): Promise<any> {
        const result = await this.model.bulkWrite(
            embeddings.map(item => ({
                updateOne: {
                    filter: { dataset_id: item.dataset_id },
                    update: {
                        $set: {
                            description: item.description,
                            createTime: item.createTime,
                            scraper: item.scraper,
                            scraperDate: item.scraperDate,
                            dataset_id: item.dataset_id,
                            embedding: item.embedding,
                        },

                    },
                    upsert: true
                },
            }))
        );
        return result;
    }
    async getEmbeddings(scraper, date) {
        return await this.model.find({ scraper: scraper, scraperDate: date }).lean().exec();
    }

    formatToQdrantId = (mongoId) => {
        return mongoId.padEnd(32, '0').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
    };
}
