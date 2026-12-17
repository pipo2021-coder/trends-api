import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import * as mongoose from 'mongoose';
import { Scraper } from '../scrapers/scrapper.schema';
export type DatasetDocument = Dataset & Document;

@Schema({ timestamps: true })
export class Dataset {
    @Prop({ unique: true })
    video_id: string;
    @Prop()
    text: string;
    @Prop()
    createTime: number;
    @Prop({ type: mongoose.Schema.Types.Mixed })
    authorMeta;
    @Prop({ type: mongoose.Schema.Types.Mixed })
    musicMeta;
    @Prop()
    webVideoUrl: string;
    @Prop()
    diggCount: number;
    @Prop()
    shareCount: number;
    @Prop()
    playCount: number;
    @Prop()
    commentCount: number;
    @Prop()
    collectCount: number;
    @Prop()
    hashtags: string[];
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Scraper' })
    scraper: Scraper[];
    @Prop()
    scraperDate: number;
}

export const datasetSchema = SchemaFactory.createForClass(Dataset);