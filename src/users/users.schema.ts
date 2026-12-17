import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Scraper } from '../scrapers/scrapper.schema';
import * as mongoose from 'mongoose';
import { Feelings } from 'src/comments/feelings/feelings/feelings.schema';
export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class User {
    @Prop({ unique: true })
    email: string;
    @Prop()
    password: string;
    @Prop({ default: null })
    rttoken: string;
    @Prop()
    name: string;
    @Prop({ default: "user-default.png" })
    avatar: string;
    @Prop({ default: 'offline' })
    status: string;
}

export const UserSchema = SchemaFactory.createForClass(User);