import { Controller, Post, Patch, Delete, Get, Param, Body, Query } from '@nestjs/common';
import { PagesService } from './pages.service';

@Controller('trendsapi/page-insights/pages')
export class PagesController {
    constructor(private _service: PagesService) { }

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

    @Post(':id/snapshots')
    async recordSnapshot(@Param('id') id: string, @Body() body: any) {
        return this._service.recordSnapshot(id, body);
    }

    @Get(':id/history')
    async getHistory(@Param('id') id: string, @Query('from') from?: string, @Query('to') to?: string) {
        return this._service.getSnapshotHistory(id, from, to);
    }

    @Post(':id/posts')
    async recordPost(@Param('id') id: string, @Body() body: any) {
        return this._service.recordPost(id, body);
    }

    @Get(':id/posts')
    async getPosts(
        @Param('id') id: string,
        @Query('limit') limit?: string,
        @Query('sort') sort?: string,
        @Query('from') from?: string,
        @Query('to') to?: string,
    ) {
        return this._service.getRecentPosts(id, limit ? parseInt(limit, 10) : 20, {
            sort: sort === 'views' ? 'views' : undefined,
            from: from ? new Date(from) : undefined,
            to: to ? new Date(to) : undefined,
        });
    }
}
