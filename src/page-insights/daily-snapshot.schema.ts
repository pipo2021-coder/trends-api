import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import * as mongoose from 'mongoose';
import { Page } from './page.schema';

export type DailySnapshotDocument = DailySnapshot & Document;

@Schema({ timestamps: true })
export class DailySnapshot {
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Page', required: true })
    pageId: Page;
    @Prop({ required: true })
    date: Date;
    @Prop({ required: true })
    followers: number;
    @Prop({ type: Number, default: null })
    impressions: number | null;
    @Prop({ type: Number, default: null })
    reach: number | null;
    @Prop({ type: Number, default: null })
    profileViews: number | null;
    @Prop({ type: Number, default: null })
    engagedUsers: number | null;
    @Prop({ type: Number, default: null })
    totalPosts: number | null;
    @Prop({ type: Number, default: null })
    totalLikesProfile: number | null;
    @Prop({ required: true, enum: ['manual', 'api', 'scraper_fallback'] })
    source: string;
    @Prop({ required: true, enum: ['ok', 'failed', 'partial'] })
    status: string;
}

export const dailySnapshotSchema = SchemaFactory.createForClass(DailySnapshot);
dailySnapshotSchema.index({ pageId: 1, date: 1 }, { unique: true });
