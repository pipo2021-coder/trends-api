import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Scraper } from '../scrapers/scrapper.schema';
import * as mongoose from 'mongoose';
import { Feelings } from 'src/comments/feelings/feelings/feelings.schema';
export type TrendsDocument = Trends & Document;

@Schema({ timestamps: true })
export class Trends {
    @Prop()
    tema_principal: string;
    @Prop()
    resumen_ejecutivo: string;
    @Prop()
    sentimiento: string;
    @Prop()
    puntos_clave: string[];
    @Prop()
    palabra_clave: string;
    @Prop()
    region: string;
    @Prop()
    confianza: string;
    @Prop()
    dataset_id: string[];
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Scraper' })
    scraper: Scraper;
    @Prop()
    scrapper_date: number;
    @Prop()
    datasets_number: number;
    @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Feelings' })
    feeling: Feelings;
    @Prop({ default: true })
    active: boolean;
}

export const trendsSchema = SchemaFactory.createForClass(Trends);