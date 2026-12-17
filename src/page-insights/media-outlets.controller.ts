import { Controller, Post, Patch, Delete, Get, Param, Body, Query } from '@nestjs/common';
import { MediaOutletsService } from './media-outlets.service';

@Controller('trendsapi/page-insights/media-outlets')
export class MediaOutletsController {
    constructor(private _service: MediaOutletsService) { }

    @Post()
    async create(@Body() body: any) {
        return this._service.create(body);
    }

    @Patch(':id')
    async update(@Param('id') id: string, @Body() body: any) {
        return this._service.update(id, body);
    }

    @Delete(':id')
    async remove(@Param('id') id: string) {
        return this._service.remove(id);
    }

    @Get()
    async findAll() {
        return this._service.findAll();
    }

    @Get(':id')
    async findOne(@Param('id') id: string) {
        return this._service.findOne(id);
    }

    @Get(':id/summary')
    async summary(@Param('id') id: string, @Query('date') date?: string) {
        return this._service.summary(id, date);
    }

    @Get(':id/history')
    async history(@Param('id') id: string, @Query('from') from: string, @Query('to') to: string) {
        return this._service.history(id, from, to);
    }
}
