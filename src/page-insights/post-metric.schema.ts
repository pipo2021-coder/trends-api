import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import * as mongoose from 'mongoose';
import { Page } from './page.schema';

export type PostMetricDocument = PostMetric & Document;

@Schema({ timestamps: true })
export class PostMetric {
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Page', required: true })
    pageId: Page;
    @Prop({ required: true })
    platformPostId: string;
    @Prop({ required: true })
    publishedAt: Date;
    @Prop({ type: Number, default: null })
    impressions: number | null;
    @Prop({ type: Number, default: null })
    reach: number | null;
    @Prop({ type: Number, default: null })
    views: number | null;
    @Prop({ type: Number, default: null })
    likes: number | null;
    @Prop({ type: Number, default: null })
    comments: number | null;
    @Prop({ type: Number, default: null })
    shares: number | null;
    @Prop({ type: Number, default: null })
    saves: number | null;
    @Prop({ type: Number, default: null })
    watchTimeAvg: number | null;
    @Prop({ type: String, default: null })
    description: string | null;
    @Prop({ type: String, default: null })
    permalinkUrl: string | null;
    @Prop({ required: true, enum: ['manual', 'api', 'scraper_fallback'] })
    source: string;
    @Prop({ required: true })
    capturedAt: Date;
}

export const postMetricSchema = SchemaFactory.createForClass(PostMetric);
