import { Injectable } from '@nestjs/common';
import { DailyReportService } from './daily-report.service';
import { PagesService } from './pages.service';
import { MediaOutletsService } from './media-outlets.service';
import { sumDeltaMetrics, averageDeltaMetrics, summarizeByPage } from './metrics.util';
import { linearForecast } from './forecast.util';

const FORECAST_LOOKBACK_DAYS = 30;
const FORECAST_HORIZON_DAYS = 7;

@Injectable()
export class GlobalMetricsService {
    constructor(
        private readonly dailyReportService: DailyReportService,
        private readonly pagesService: PagesService,
        private readonly mediaOutletsService: MediaOutletsService,
    ) { }

    // Si no hay un DailyReport exacto para la fecha pedida (típicamente "hoy", antes de que
    // corra el cron), cae al último reporte generado en vez de devolver null — evita tapar
    // toda la vista ("Sin reporte para esta fecha") cuando sí hay datos recientes válidos.
    async summary(dateStr?: string) {
        const report = dateStr
            ? (await this.dailyReportService.getByDate(dateStr)) ?? (await this.dailyReportService.getLatest())
            : await this.dailyReportService.getLatest();
        if (!report) return null;
        return report.summaryJson;
    }

    async history(fromStr: string, toStr: string) {
        const reports = await this.dailyReportService.getHistory(fromStr, toStr);
        return reports.map((r) => ({
            date: r.summaryJson.date,
            global: r.summaryJson.global,
            by_platform: r.summaryJson.by_platform,
        }));
    }

    async ranking(metric: 'growth' | 'engagement', platform: string) {
        return this.dailyReportService.getRanking(metric, platform);
    }

    private async resolvePageNames(pages: any[]): Promise<Map<string, string>> {
        const outletIds = [...new Set(pages.map((p: any) => p.mediaOutletId?.toString()).filter(Boolean))];
        const outlets = await this.mediaOutletsService.findByIds(outletIds);
        const outletNameById = new Map(outlets.map((o: any) => [o._id.toString(), o.name]));
        return new Map(
            pages.map((p: any) => [
                p._id.toString(),
                (p.mediaOutletId && outletNameById.get(p.mediaOutletId.toString())) || p.name || p.handleOrUrl,
            ]),
        );
    }

    async topPosts(fromStr?: string, toStr?: string, limitStr?: string) {
        const to = toStr ? new Date(toStr) : new Date();
        const from = fromStr ? new Date(fromStr) : new Date(to.getTime() - 48 * 60 * 60 * 1000);
        const limit = limitStr ? parseInt(limitStr, 10) : 10;

        const posts = await this.pagesService.getTopPosts(from, to, limit);
        const pageIds = [...new Set(posts.map((p: any) => p.pageId.toString()))];
        const pages = await this.pagesService.findByIds(pageIds);
        const pageById = new Map(pages.map((p: any) => [p._id.toString(), p]));
        const pageNameById = await this.resolvePageNames(pages);

        return posts.map((post: any) => {
            const page = pageById.get(post.pageId.toString());
            return {
                postId: post._id.toString(),
                pageId: post.pageId.toString(),
                pageName: page ? pageNameById.get(page._id.toString()) : null,
                pageUrl: page ? page.handleOrUrl : null,
                platform: page ? page.platform : null,
                platformPostId: post.platformPostId,
                description: post.description,
                permalinkUrl: post.permalinkUrl ?? null,
                views: post.views,
                likes: post.likes,
                comments: post.comments,
                shares: post.shares,
                publishedAt: post.publishedAt,
                capturedAt: post.capturedAt,
            };
        });
    }

    async topPostsByEngagement(fromStr?: string, toStr?: string, limitStr?: string) {
        const to = toStr ? new Date(toStr) : new Date();
        const from = fromStr ? new Date(fromStr) : new Date(to.getTime() - 48 * 60 * 60 * 1000);
        const limit = limitStr ? parseInt(limitStr, 10) : 10;

        const posts = await this.pagesService.getTopPostsByEngagement(from, to, limit);
        const pageIds = [...new Set(posts.map((p: any) => p.pageId.toString()))];
        const pages = await this.pagesService.findByIds(pageIds);
        const pageById = new Map(pages.map((p: any) => [p._id.toString(), p]));
        const pageNameById = await this.resolvePageNames(pages);

        return posts.map((post: any) => {
            const page = pageById.get(post.pageId.toString());
            return {
                postId: post._id.toString(),
                pageId: post.pageId.toString(),
                pageName: page ? pageNameById.get(page._id.toString()) : null,
                pageUrl: page ? page.handleOrUrl : null,
                platform: page ? page.platform : null,
                platformPostId: post.platformPostId,
                description: post.description,
                permalinkUrl: post.permalinkUrl ?? null,
                views: post.views,
                likes: post.likes,
                comments: post.comments,
                shares: post.shares,
                publishedAt: post.publishedAt,
                capturedAt: post.capturedAt,
            };
        });
    }

    async forecast() {
        const to = new Date();
        const from = new Date(to);
        from.setUTCDate(from.getUTCDate() - FORECAST_LOOKBACK_DAYS);

        const reports = await this.dailyReportService.getHistory(
            from.toISOString().slice(0, 10),
            to.toISOString().slice(0, 10),
        );

        const followersSeries = reports
            .map((r: any) => ({ date: r.summaryJson.date, value: r.summaryJson.global.followers.value }))
            .filter((p: any): p is { date: string; value: number } => p.value !== null);
        const impressionsSeries = reports
            .map((r: any) => ({ date: r.summaryJson.date, value: r.summaryJson.global.impressions.value }))
            .filter((p: any): p is { date: string; value: number } => p.value !== null);

        return {
            followers: {
                history: followersSeries,
                forecast: linearForecast(followersSeries, FORECAST_HORIZON_DAYS),
            },
            impressions: {
                history: impressionsSeries,
                forecast: linearForecast(impressionsSeries, FORECAST_HORIZON_DAYS),
            },
        };
    }

    private async groupLatestByPage(): Promise<{ by_page: any[]; pageIdToOutlet: Map<string, any> } | null> {
        const latest = await this.dailyReportService.getLatest();
        if (!latest) return null;
        const by_page: any[] = latest.summaryJson.by_page;
        const pages = await this.pagesService.findByIds(by_page.map((p) => p.page_id));
        const outletIds = pages.map((p) => p.mediaOutletId.toString());
        const outlets = await this.mediaOutletsService.findByIds(outletIds);
        const outletById = new Map(outlets.map((o) => [o._id.toString(), o]));
        const pageIdToOutlet = new Map(
            pages.map((p) => [p._id.toString(), outletById.get(p.mediaOutletId.toString())]),
        );
        return { by_page, pageIdToOutlet };
    }

    async byRegion() {
        const grouped = await this.groupLatestByPage();
        if (!grouped) return [];
        const byRegion: Record<string, any[]> = {};
        for (const p of grouped.by_page) {
            const outlet = grouped.pageIdToOutlet.get(p.page_id);
            const region = outlet ? outlet.region : 'Sin región';
            if (!byRegion[region]) byRegion[region] = [];
            byRegion[region].push(p);
        }
        return Object.entries(byRegion).map(([region, pages]) => {
            const { aggregate, by_platform } = summarizeByPage(pages);
            return { region, ...aggregate, by_platform };
        });
    }

    async byEditorialLine() {
        const grouped = await this.groupLatestByPage();
        if (!grouped) return [];
        const byLine: Record<string, any[]> = {};
        for (const p of grouped.by_page) {
            const outlet = grouped.pageIdToOutlet.get(p.page_id);
            const line = outlet && outlet.editorialLine ? outlet.editorialLine : 'Sin línea editorial';
            if (!byLine[line]) byLine[line] = [];
            byLine[line].push(p);
        }
        return Object.entries(byLine).map(([editorialLine, pages]) => ({
            editorialLine,
            followers: sumDeltaMetrics(pages.map((p) => p.followers)),
            impressions: sumDeltaMetrics(pages.map((p) => p.impressions)),
            engagement_rate: averageDeltaMetrics(pages.map((p) => p.engagement_rate)),
        }));
    }
}
