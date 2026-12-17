import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import * as mongoose from 'mongoose';

export type DailyReportDocument = DailyReport & Document;

@Schema({ timestamps: true })
export class DailyReport {
    @Prop({ required: true, unique: true })
    date: Date;
    @Prop({ type: mongoose.Schema.Types.Mixed, required: true })
    summaryJson: Record<string, any>;
}

export const dailyReportSchema = SchemaFactory.createForClass(DailyReport);
