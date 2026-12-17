import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import * as mongoose from 'mongoose';
import { MediaOutlet } from './media-outlet.schema';

export type PageDocument = Page & Document;

@Schema({ timestamps: true })
export class Page {
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'MediaOutlet', required: true })
    mediaOutletId: MediaOutlet;
    @Prop({ type: String, default: null })
    name: string | null;
    @Prop({ required: true, enum: ['tiktok', 'facebook', 'instagram'] })
    platform: string;
    @Prop({ required: true })
    handleOrUrl: string;
    @Prop({ type: String, default: null })
    externalId: string | null;
    @Prop({ default: 'principal' })
    accountRole: string;
    @Prop({ default: true })
    active: boolean;
    @Prop({ type: String, enum: ['ok', 'error'], default: null })
    lastSyncStatus: 'ok' | 'error' | null;
    @Prop({ type: Date, default: null })
    lastSyncAt: Date | null;
    @Prop({ type: String, default: null })
    lastSyncError: string | null;
}

export const pageSchema = SchemaFactory.createForClass(Page);
