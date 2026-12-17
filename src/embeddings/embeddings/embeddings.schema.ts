import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import * as mongoose from 'mongoose';
import { Dataset } from '../../datasets/dataset.schema';
import { Scraper } from '../../scrapers/scrapper.schema';
export type EmbeddingDocument = Embedding & Document;

@Schema({ timestamps: true })
export class Embedding {
    @Prop()
    description: string;
    @Prop()
    createTime: number;
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Scraper' })
    scraper: Scraper;
    @Prop()
    scraperDate: number;
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Dataset', unique: true })
    dataset_id: Dataset;
    @Prop()
    embedding: number[];
}

export const embeddingSchema = SchemaFactory.createForClass(Embedding);