import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import * as mongoose from 'mongoose';
import { DailyReport } from './daily-report.schema';

export type PageInsightsReportDocument = PageInsightsReport & Document;

@Schema({ timestamps: true })
export class PageInsightsReport {
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'DailyReport', required: true })
    dailyReportId: DailyReport;
    @Prop({ required: true })
    date: string;
    @Prop({ required: true })
    growthFollowersChart: string;
    @Prop({ required: true })
    growthViewsChart: string;
    @Prop({ required: true })
    growthEngagementChart: string;
    @Prop({ required: true })
    growthPostsChart: string;
    @Prop({ required: true })
    forecastFollowersChart: string;
    @Prop({ required: true })
    forecastImpressionsChart: string;
    @Prop({ required: true })
    topPostsEngagement: string;
    @Prop({ required: true })
    topPostsViews: string;
    @Prop({ required: true })
    byRegion: string;
}

export const pageInsightsReportSchema = SchemaFactory.createForClass(PageInsightsReport);
pageInsightsReportSchema.index({ date: 1 }, { unique: true });
