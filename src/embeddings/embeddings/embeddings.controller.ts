import { Body, Controller, Post, Param, Get } from '@nestjs/common';
import { EmbeddingsService } from './embeddings.service';
@Controller('trendsapi/embeddings')
export class EmbeddingsController {
    constructor(
        private readonly _service: EmbeddingsService,
    ) { }
    @Post("generateEmbeddings")
    async generateEmbeddings(@Body() body) {
        return this._service.generateEmbeddingsFromDatasets(body);
    }
    @Post("saveEmbeddings/:scraper_id/:scraperDate")
    async saveEmbeddings(@Body() body, @Param('scraper_id') scraper_id, @Param('scraperDate') scraperDate) {
        const addEmbedding = body
            .map(objeto => ({
                ...objeto,
                scraper: scraper_id,
                scraperDate: scraperDate
            }));
        const embeddings = await this._service.saveEmbeddings(addEmbedding);
        return embeddings;
    }
    @Get("getEmbeddings/:scraper_id/:scraperDate")
    async getEmbeddings(@Param('scraper_id') scraper_id, @Param('scraperDate') scraperDate) {
        const embeddings = await this._service.getEmbeddings(scraper_id, scraperDate);
        return embeddings;
    }
}
