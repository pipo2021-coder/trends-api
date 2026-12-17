import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import * as mongoose from 'mongoose';
export type UrlDocument = Url & Document;

@Schema({ timestamps: true })
export class Url {
    @Prop()
    url: string;
    @Prop({ default: 'null' })
    action: string;
    @Prop({ default: 'null' })
    hostname: string;
    @Prop({ default: 'null' })
    user: string;
    @Prop({ default: 'null' })
    ip: string;
    @Prop({ default: 'null' })
    mac: string;
}

export const UrlSchema = SchemaFactory.createForClass(Url);