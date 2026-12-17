import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import * as mongoose from 'mongoose';
import { Page } from './page.schema';

export type PlatformCredentialDocument = PlatformCredential & Document;

@Schema({ timestamps: true })
export class PlatformCredential {
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Page', required: true })
    pageId: Page;
    @Prop({ required: true })
    platform: string;
    @Prop({ required: true })
    accessTokenEncrypted: string;
    @Prop({ type: String, default: null })
    refreshTokenEncrypted: string | null;
    @Prop({ required: true })
    expiresAt: Date;
}

export const platformCredentialSchema = SchemaFactory.createForClass(PlatformCredential);
platformCredentialSchema.index({ pageId: 1, platform: 1 }, { unique: true });
