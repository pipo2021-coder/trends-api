import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { MediaOutlet } from './media-outlet.schema';
import { DailyReportService } from './daily-report.service';
import { PagesService } from './pages.service';
import { summarizeByPage } from './metrics.util';

@Injectable()
export class MediaOutletsService {
    constructor(
        @InjectModel('MediaOutlet') private readonly model: Model<MediaOutlet>,
        private readonly dailyReportService: DailyReportService,
        private readonly pagesService: PagesService,
    ) { }

    async create(body: any) {
        return this.model.create(body);
    }

    async update(id: string, body: any) {
        return this.model.findByIdAndUpdate(id, body, { new: true });
    }

    async remove(id: string) {
        return this.model.findByIdAndDelete(id);
    }

    async findAll() {
        return this.model.find();
    }

    async findOne(id: string) {
        return this.model.findById(id);
    }

    async findByIds(ids: string[]) {
        return this.model.find({ _id: { $in: ids } });
    }

    // Mismo criterio que GlobalMetricsService.summary(): sin reporte exacto para la fecha
    // pedida, cae al último generado en vez de null.
    async summary(mediaOutletId: string, dateStr?: string) {
        const report = dateStr
            ? (await this.dailyReportService.getByDate(dateStr)) ?? (await this.dailyReportService.getLatest())
            : await this.dailyReportService.getLatest();
        if (!report) return null;

        const pages = await this.pagesService.findByMediaOutletId(mediaOutletId);
        const pageIds = new Set(pages.map((p: any) => p._id.toString()));
        const byPage = (report.summaryJson.by_page as any[]).filter((p) => pageIds.has(p.page_id));
        if (byPage.length === 0) return null;

        const { aggregate, by_platform } = summarizeByPage(byPage);
        return { date: report.summaryJson.date, aggregate, by_platform };
    }

    async history(mediaOutletId: string, fromStr: string, toStr: string) {
        const reports = await this.dailyReportService.getHistory(fromStr, toStr);
        const pages = await this.pagesService.findByMediaOutletId(mediaOutletId);
        const pageIds = new Set(pages.map((p: any) => p._id.toString()));

        return reports.map((r) => {
            const byPage = (r.summaryJson.by_page as any[]).filter((p) => pageIds.has(p.page_id));
            const { aggregate, by_platform } = summarizeByPage(byPage);
            return { date: r.summaryJson.date, aggregate, by_platform };
        });
    }
}
