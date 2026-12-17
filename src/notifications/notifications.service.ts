import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
@Injectable()
export class NotificationsService {
    private readonly evoUrl
    private readonly apiKey
    private readonly instance
    private readonly myPhone
    constructor(
        @InjectModel("Url") private model: Model<any>,
        private readonly configService: ConfigService

    ) {

        this.evoUrl = this.configService.get<string>('EVOLUTION_API_URL');
        this.apiKey = this.configService.get<string>('EVOLUTION_API_KEY');
        this.instance = this.configService.get<string>('EVOLUTION_INSTANCE_NAME');
        this.myPhone = this.configService.get<string>('EVOLUTION_PHONE');
    }


    async sendWhatsAppError(message: string) {
        const whatsappPayload = {
            number: this.configService.get<string>('EVOLUTION_PHONE'),
            text: `🚨 *API GATEWAY ERROR*\n\n${message}`
        };
        try {
            const { data } = await axios.post(
                `${this.configService.get<string>('EVOLUTION_API_URL')}/message/sendText/${this.configService.get<string>('EVOLUTION_INSTANCE_NAME')}`,
                whatsappPayload,
                { headers: { 'apikey': this.configService.get<string>('INSTANCE_API_KEY') } }
            );
            return data;
        } catch (error) {
            const errorMsg = error.response?.data || error.message;
            console.error('❌ Error enviando al grupo:', JSON.stringify(errorMsg, null, 2));
            throw error;
        }
    }
    async sendMedia(number: string, media: { fileName: string; caption: string; media: string; mimeType: string; mediatype?: string }) {
        const whatsappPayload = {
            number,
            mediatype: media.mediatype ?? 'document',
            fileName: media.fileName,
            caption: media.caption,
            media: media.media,
            mimeType: media.mimeType,
        };
        try {
            const { data } = await axios.post(
                `${this.configService.get<string>('EVOLUTION_API_URL')}/message/sendMedia/${this.configService.get<string>('EVOLUTION_INSTANCE_NAME')}`,
                whatsappPayload,
                { headers: { 'apikey': this.configService.get<string>('INSTANCE_API_KEY') } }
            );
            return data;
        } catch (error) {
            const errorMsg = error.response?.data || error.message;
            console.error('❌ Error enviando al grupo:', JSON.stringify(errorMsg, null, 2));
            throw error;
        }
    }
    async urlNotification(data: any): Promise<any> {
        const cleanUrl = data.url.split('?')[0];
        const operations = [{
            updateOne: {
                filter: { url: cleanUrl, action: data.action },
                update: {
                    $setOnInsert: {
                        ...data,
                        url: cleanUrl,
                        createdAt: new Date()
                    }
                },
                upsert: true
            }
        }];

        const result = await this.model.bulkWrite(operations);
        if (result.upsertedCount > 0) {
            const newUrl = await this.model.findOne({ url: cleanUrl, action: data.action });
            const formattedDate = new Intl.DateTimeFormat('es-BO', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            }).format(newUrl.createdAt);
            const whatsappPayload = {
                number: this.configService.get<string>('EVOLUTION_GROUP2_ID'),
                text: `🚨 *URL NOTIFICATION*\n${newUrl.url}\n*DATE*: ${formattedDate}\n*HOSTNAME*: ${newUrl.hostname}\n*USER*: ${newUrl.user}\n*IP*: ${newUrl.ip}\n*MAC*: ${newUrl.mac}\n*ACTION*: ${newUrl.action}`
            };
            try {
                const { data } = await axios.post(
                    `${this.configService.get<string>('EVOLUTION_API_URL')}/message/sendText/${this.configService.get<string>('EVOLUTION_INSTANCE_NAME')}`,
                    whatsappPayload,
                    { headers: { 'apikey': this.configService.get<string>('INSTANCE_API_KEY') } }
                );
                return data;
            } catch (error) {
                const errorMsg = error.response?.data || error.message;
                console.error('❌ Error enviando al grupo:', JSON.stringify(errorMsg, null, 2));
                throw error;
            }
        }

    }
    async sendMessage(text: string) {
        const whatsappPayload = {
            number: this.configService.get<string>('EVOLUTION_PHONE'),
            text: text
        };
        try {
            const { data } = await axios.post(
                `${this.configService.get<string>('EVOLUTION_API_URL')}/message/sendText/${this.configService.get<string>('EVOLUTION_INSTANCE_NAME')}`,
                whatsappPayload,
                { headers: { 'apikey': this.configService.get<string>('INSTANCE_API_KEY') } }
            );
            return data;
        } catch (error) {
            const errorMsg = error.response?.data || error.message;
            console.error('❌ Error enviando al grupo:', JSON.stringify(errorMsg, null, 2));
            throw error;
        }
    }
}