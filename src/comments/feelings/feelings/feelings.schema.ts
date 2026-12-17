import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import * as mongoose from 'mongoose';
import { Trends } from 'src/trends/trends.schema';
export type FeelingsDocument = Feelings & Document;

@Schema({ timestamps: true })
export class Feelings {
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Trends' })
    trend_id: Trends;
    @Prop()
    feeling: string
    @Prop()
    trust: number
    @Prop()
    summary: string;
    @Prop()
    representative_sentence: string;
    @Prop()
    valid_count: number;
    @Prop()
    discarded_count: number;
}

export const feelingSchema = SchemaFactory.createForClass(Feelings);