import { Controller, Post, Body, Get, Param, Put } from '@nestjs/common';
import { ScrapersService } from './scrapers.service';

@Controller('trendsapi/scrapers')
export class ScrapersController {

    constructor(private readonly _service: ScrapersService) { }

    @Post('create')
    async saveScraper(@Body() body) {
        const saveScraper = await this._service.create(body);
        return saveScraper;
    }
    @Get('getScraper/:id')
    async getScraper(@Param('id') id: string) {
        const scraper = await this._service.getScraper(id);
        return scraper;
    }
    @Get('getScrapersDashboard')
    async getScrapersDashboard() {
        const scrapers = await this._service.getScrapersDashboard();
        return scrapers;
    }
    @Put('updateScraperState/:id/:state')
    async updateScraperState(@Param('id') id: string, @Param('state') state: string) {
        const d = new Date();
        const fechaTexto = d.toLocaleString("en-US", { timeZone: "America/La_Paz" });
        const hoyEnZona = new Date(fechaTexto);
        const epochMedianoche = Math.floor(hoyEnZona.getTime() / 1000);
        const updateScraper = await this._service.updateScraperState(id, state);
        return updateScraper;
    }
    @Put('updateScraper/:id')
    async updateScraper(@Param('id') id: string, @Body() scraper) {
        const updateScraper = await this._service.updateScraper(id, scraper);
        return updateScraper;
    }
    @Get('enableCron/:id')
    async activateCron(@Param('id') id: string) {
        const activateCron = await this._service.activateCron(id);
        return activateCron;
    }
    @Get('disableCron/:id')
    async disableCron(@Param('id') id: string) {
        const disableCron = await this._service.disableCron(id);
        return disableCron;
    }
    @Get('disableScraper/:id')
    async disableScraper(@Param('id') id: string) {
        const disableScraper = await this._service.updateScraperState(id, 'disabled');
        return disableScraper;
    }
    @Get('getTopAuthors')
    async getTopAuthors() {
        return await this._service.getTopAuthors();
    }
}
