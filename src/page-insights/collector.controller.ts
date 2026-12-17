import { Controller, Post } from '@nestjs/common';
import { CollectorService } from './collector.service';

@Controller('trendsapi/page-insights/jobs')
export class CollectorController {
    constructor(private _service: CollectorService) { }

    @Post('collect-daily-facebook')
    async collectDailyFacebook() {
        return this._service.collectDailyFacebook();
    }

    @Post('collect-daily-tiktok')
    async collectDailyTikTok() {
        return this._service.collectDailyTikTok();
    }

    @Post('collect-daily-instagram')
    async collectDailyInstagram() {
        return this._service.collectDailyInstagram();
    }
}
