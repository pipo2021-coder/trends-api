import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import * as mongoose from 'mongoose';
import { Scraper } from '../scrapers/scrapper.schema';
export type CommentsDocument = Comments & Document;

@Schema({ timestamps: true })
export class Comments {
    @Prop()
    video_id: string;
    @Prop()
    videoWebUrl: string;
    @Prop({ unique: true })
    id: string;
    @Prop()
    text: string;
    @Prop()
    likes: number;
    @Prop()
    created_at: string;
    @Prop()
    replies_count: number;
    @Prop({ type: mongoose.Schema.Types.Mixed })
    author: {
        id?: string;
        name?: string;
        nickName?: string;
        avatar?: string;
    };
}

export const commentsSchema = SchemaFactory.createForClass(Comments);