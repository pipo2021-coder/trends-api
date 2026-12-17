import { Controller, Param, Get } from '@nestjs/common';
import { FeelingsService } from './feelings.service';
import { Body, Post } from '@nestjs/common';
import { TrendsService } from 'src/trends/trends.service';

@Controller('trendsapi/feelings')
export class FeelingsController {
    constructor(
        private _service: FeelingsService,
        private trendsService: TrendsService,
    ) { }

    @Post("saveFeeling/:trend_id")
    async saveFeelings(@Body() body: any, @Param("trend_id") trend_id) {
        body.trend_id = trend_id;
        const feeling = await this._service.saveFeelings(body);
        const updateTrend = await this.trendsService.updateTrend(trend_id, feeling);
        return { feeling, updateTrend };
    }
    @Get("getFeeling/:trend")
    async getFeeling(@Param("trend") trendId) {
        return this._service.analyzeFeelingForTrend(trendId);
    }
}
