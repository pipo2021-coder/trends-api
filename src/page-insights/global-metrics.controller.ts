import { Controller, Get, Query } from '@nestjs/common';
import { GlobalMetricsService } from './global-metrics.service';

@Controller('trendsapi/page-insights/global')
export class GlobalMetricsController {
    constructor(private _service: GlobalMetricsService) { }

    @Get('summary')
    async summary(@Query('date') date?: string) {
        return this._service.summary(date);
    }

    @Get('history')
    async history(@Query('from') from: string, @Query('to') to: string) {
        return this._service.history(from, to);
    }

    @Get('top-posts')
    async topPosts(@Query('from') from?: string, @Query('to') to?: string, @Query('limit') limit?: string) {
        return this._service.topPosts(from, to, limit);
    }

    @Get('ranking')
    async ranking(@Query('metric') metric: 'growth' | 'engagement', @Query('platform') platform: string) {
        return this._service.ranking(metric, platform || 'all');
    }

    @Get('by-region')
    async byRegion() {
        return this._service.byRegion();
    }

    @Get('by-editorial-line')
    async byEditorialLine() {
        return this._service.byEditorialLine();
    }

    @Get('forecast')
    async forecast() {
        return this._service.forecast();
    }
}
