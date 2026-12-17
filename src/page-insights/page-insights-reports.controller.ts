import { Controller, Post, Get, Param, Res } from '@nestjs/common';
import express from 'express';
import { PageInsightsReportsService } from './page-insights-reports.service';

@Controller('trendsapi/page-insights')
export class PageInsightsReportsController {
    constructor(private readonly _service: PageInsightsReportsService) { }

    @Post('jobs/generate-daily-pdf-report/:date')
    async generate(@Param('date') date: string) {
        return this._service.buildAndSaveReport(date);
    }

    @Get('reports/latest')
    async getLatest() {
        return this._service.getLatestReport();
    }

    @Get('reports/history')
    async getHistory() {
        return this._service.getReportHistory();
    }

    @Get('reports/json/:reportId')
    async getJson(@Param('reportId') reportId: string) {
        const report = await this._service.getReport(reportId);
        return this._service.parseReport(report);
    }

    @Get('reports/pdf/:reportId')
    async getPdf(@Param('reportId') reportId: string, @Res() res: express.Response) {
        const { buffer } = await this._service.renderReportPdf(reportId);
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename=page-insights-${reportId}.pdf`,
            'Content-Length': buffer.length.toString(),
        });
        return res.send(buffer);
    }
}
