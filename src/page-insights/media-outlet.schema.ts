import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type MediaOutletDocument = MediaOutlet & Document;

@Schema({ timestamps: true })
export class MediaOutlet {
    @Prop({ required: true })
    name: string;
    @Prop({ required: true })
    region: string;
    @Prop({ type: String, default: null })
    targetAudiencePrimary: string | null;
    @Prop({ type: String, default: null })
    targetAudienceSecondary: string | null;
    @Prop({ type: String, default: null })
    editorialLine: string | null;
    @Prop({ default: true })
    active: boolean;
}

export const mediaOutletSchema = SchemaFactory.createForClass(MediaOutlet);
