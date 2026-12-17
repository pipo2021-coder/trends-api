import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import * as mongoose from 'mongoose';
import { Scraper } from '../scrapers/scrapper.schema';
export type ReportDocument = Report & Document;
@Schema({ timestamps: true })
export class Report {
    @Prop()
    scraper: string;
    @Prop()
    query: string;
    @Prop()
    hashtags: string;
    @Prop()
    metricas: string;
    @Prop()
    analisisWordCloud: string;
    @Prop()
    trends: string;
    @Prop()
    recomendaciones: string;
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Scraper' })
    scraperId: Scraper;
    @Prop()
    scraperDate: number;
    @Prop()
    wordsCloud: string;
    @Prop()
    generalChart: string;
    @Prop()
    trendsChart: string;
    @Prop()
    similarityChart: string;
    @Prop()
    bubbleChart: string;

}
export const reportSchema = SchemaFactory.createForClass(Report);