import { Controller, Get, Param, Res } from '@nestjs/common';
import { ReportsService } from './reports.service';
import express from 'express';

@Controller('trendsapi/reports')
export class ReportsController {
    constructor(private _service: ReportsService) { }

    @Get("saveReport/:scraperId/:date")
    async saveReport(@Param("scraperId") scraperId: string, @Param("date") date: number) {
        return this._service.buildAndSaveReport(scraperId, date);
    }

    // Reporte más reciente de un scraper, ya parseado (sin stringify en los campos JSON) — para
    // que el dashboard lo consuma directo sin tener que generar el PDF.
    @Get("latest/:scraperId")
    async getLatest(@Param("scraperId") scraperId: string) {
        const report = await this._service.getLatestReportByScraper(scraperId);
        return this._service.parseReport(report);
    }

    // Historial liviano de reportes de un scraper (solo fecha/id) — para un selector de corte en
    // el dashboard.
    @Get("history/:scraperId")
    async getHistory(@Param("scraperId") scraperId: string) {
        return this._service.getReportHistory(scraperId);
    }

    // Reporte puntual por id, ya parseado — para cuando el dashboard elige un corte del historial.
    @Get("json/:reportId")
    async getReportJson(@Param("reportId") reportId: string) {
        const report = await this._service.getReport(reportId);
        return this._service.parseReport(report);
    }

    @Get("generateReport/:reportId")
    async generateReport(@Param("reportId") reportId: string, @Res() res: express.Response) {
        const { buffer, reportData } = await this._service.renderReportPdf(reportId);
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'attachment; filename=' + reportData.scraperId + '.pdf',
            'Content-Length': buffer.length.toString(),
        });
        return res.send(buffer);
    }

    @Get("sendReport/:reportId")
    async sendReport(@Param("reportId") reportId: string) {
        return this._service.sendReportToWhatsApp(reportId, 'individual');
    }
}
