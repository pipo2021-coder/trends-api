import { Controller } from '@nestjs/common';
import { CommentsService } from './comments.service';
import { Post, Param, Body, Get } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { ConfigService } from '@nestjs/config';

@Controller('trendsapi/comments')
export class CommentsController {

    constructor(private _service: CommentsService, private configService: ConfigService) {
    }
    @Post("saveComments")
    async saveComments(@Body() body) {
        // El nuevo formato (microservicio Python) ya trae video_id asignado por el caller;
        // videoWebUrl solo existe en payloads viejos de Apify.
        const addComments = body.map(objeto => ({
            ...objeto,
            video_id: objeto.video_id ?? objeto.videoWebUrl?.split('/video/')[1]?.split('?')[0],
        }));
        const saveComments = await this._service.saveComments(addComments);
        return saveComments;
    }
    @Post("getCommentsDataset")
    async getCommentsDataset(@Body() body) {
        const getCommentsDataset = await this._service.getCommentsDataset(body.url);
        return getCommentsDataset;
    }
    @Get("getComments/:dataset_id")
    async getComments(@Param("dataset_id") dataset_id) {
        const getComments = await this._service.getComments(dataset_id);
        return getComments;
    }


}
