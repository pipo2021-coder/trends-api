import { Controller, Post, Param } from '@nestjs/common';
import { DailyReportService } from './daily-report.service';

@Controller('trendsapi/page-insights/jobs')
export class DailyReportController {
    constructor(private _service: DailyReportService) { }

    @Post('generate-daily-report/:date')
    async generate(@Param('date') date: string) {
        return this._service.generateForDate(date);
    }
}
