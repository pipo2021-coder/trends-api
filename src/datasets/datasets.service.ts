import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { text } from 'stream/consumers';
@Injectable()
export class DatasetsService {
    constructor(
        @InjectModel("Dataset") private model: Model<any>,
    ) { }

    // Normaliza los campos comunes (video_id, text limpio, scraper, scraperDate) antes de
    // guardar. Único punto de entrada — antes estaba duplicado en DatasetsController y
    // CronService. Antes también re-filtraba por fecha (fijo ~48hs, sin importar el
    // videoSearchDateFilter que el scraper ya pidió) y por "debe tener hashtags" — se sacaron
    // ambos: el rango de fechas ya lo decide el scraper al buscar, no hay que recortarlo de
    // nuevo acá, y un video de una búsqueda por searchQueries puede no traer hashtags y sigue
    // siendo dato válido.
    buildDatasetRecords(scraper_id: string, scraperDate: any, body: any[]) {
        return body
            .filter(objeto => !!objeto.id)
            .map(objeto => ({
                ...objeto,
                video_id: objeto.id,
                text: (objeto.text || "")
                    .replace(/\n/g, " ")
                    .replace(/[^\x20-\x7EÀ-ÿŒœŸ]/g, "")
                    .trim(),
                scraper: scraper_id,
                scraperDate: scraperDate,
            }));
    }

    async saveDataset(dataset): Promise<any> {
        return await this.model.bulkWrite(
            dataset.map(item => ({
                updateOne: {
                    filter: { video_id: item.video_id },
                    update: {
                        $set: {
                            video_id: item.video_id,
                            text: item.text,
                            createTime: item.createTime,
                            authorMeta: item.authorMeta,
                            musicMeta: item.musicMeta,
                            webVideoUrl: item.webVideoUrl,
                            hashtags: item.hashtags,
                            scraperDate: item.scraperDate,
                            diggCount: item.diggCount,
                            shareCount: item.shareCount,
                            playCount: item.playCount,
                            collectCount: item.collectCount,
                            commentCount: item.commentCount,
                        },
                        $addToSet: {
                            scraper: new Types.ObjectId(item.scraper)
                        }

                    },
                    upsert: true
                },

            }))
        );
    }
    async getDataset(scraper_id: string, date) {
        return await this.model.find({ scraper: scraper_id, scraperDate: date });
    }
    async findManyByIds(idsArray: string[]) {
        const objectIds = idsArray.map(id => new Types.ObjectId(id));
        return await this.model.find({
            _id: { $in: objectIds }
        });
    }
}
