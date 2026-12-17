import { Controller, Post, Param, Body, Get } from '@nestjs/common';
import { DatasetsService } from './datasets.service';
import { CommentsService } from '../comments/comments.service';
import { CronService } from 'src/cron/cron.service';
@Controller('trendsapi/datasets')
export class DatasetsController {
    constructor(private _service: DatasetsService, private _commentsService: CommentsService) { }
    @Post("saveDataset/:scraper_id/:scraperDate")
    async saveDataset(@Param('scraper_id') scraper_id: string, @Param('scraperDate') scraperDate, @Body() body) {
        const addScraper = this._service.buildDatasetRecords(scraper_id, scraperDate, body);
        if (addScraper.length == 0) {
            return { message: "Muestra Insuficiente" };
        }
        const saveDataset = await this._service.saveDataset(addScraper);

        // Los comentarios ahora vienen embebidos en cada video (video.comments), ya no por commentsDatasetUrl.
        // El objeto comentario no trae su propio video_id, se lo asignamos ac\u00E1 desde el video padre.
        const commentsToSave = addScraper.flatMap(video =>
            Array.isArray(video.comments)
                ? video.comments.map(comment => ({ ...comment, video_id: video.video_id, videoWebUrl: video.webVideoUrl }))
                : []
        );
        if (commentsToSave.length > 0) {
            await this._commentsService.saveComments(commentsToSave);
        }

        return saveDataset;
    }
    @Get("getDataset/:scraper_id/:date")
    async getDataset(@Param('scraper_id') scraper_id: string, @Param('date') date) {
        const dataset = await this._service.getDataset(scraper_id, date);
        return dataset;
    }
    @Post("getManyDataset")
    async getManyDataset(@Body() body: any) {
        const datasets = await this._service.findManyByIds(body.dataset_id);
        return datasets;
    }
    /*    @Get("testCron")
       async testCron() {
           return await this.cronService.scraperUpdate();
       } */
}
