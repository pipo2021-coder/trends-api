import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DailyReport } from './daily-report.schema';
import { PagesService } from './pages.service';
import {
    calculateDelta,
    calculateEngagementRate,
    detectAlerts,
    buildDailyReportSummary,
    FOLLOWER_DROP_STREAK_DAYS,
    Alert,
    PageMetricsForSummary,
    sumEngagementAbs,
} from './metrics.util';

@Injectable()
export class DailyReportService {
    constructor(
        @InjectModel('DailyReport') private readonly model: Model<DailyReport>,
        @InjectModel('MediaOutlet') private readonly mediaOutletModel: Model<any>,
        private readonly pagesService: PagesService,
    ) { }

    async generateForDate(dateStr: string) {
        const date = new Date(dateStr);
        const yesterday = new Date(date);
        yesterday.setDate(yesterday.getDate() - 1);
        const weekAgo = new Date(date);
        weekAgo.setDate(weekAgo.getDate() - 7);
        const streakStart = new Date(date);
        streakStart.setDate(streakStart.getDate() - FOLLOWER_DROP_STREAK_DAYS);

        const pages = await this.pagesService.findActive();
        const pagesMetrics: PageMetricsForSummary[] = [];
        const allAlerts: Alert[] = [];

        const outletIds = [...new Set(pages.map((p: any) => p.mediaOutletId?.toString()).filter(Boolean))];
        const outlets = await this.mediaOutletModel.find({ _id: { $in: outletIds } });
        const outletNameById = new Map(outlets.map((o: any) => [o._id.toString(), o.name]));

        for (const page of pages) {
            const pageId = page._id.toString();
            const outletName = (page as any).mediaOutletId ? outletNameById.get((page as any).mediaOutletId.toString()) : null;
            const pageName = outletName || page.name || page.handleOrUrl;

            const [todaySnapshot, yesterdaySnapshot, streakSnapshots] = await Promise.all([
                this.pagesService.getSnapshotByDate(pageId, date),
                this.pagesService.getSnapshotByDate(pageId, yesterday),
                this.pagesService.getSnapshotsInRange(pageId, streakStart, date),
            ]);

            const followers = calculateDelta(
                todaySnapshot ? todaySnapshot.followers : null,
                yesterdaySnapshot ? yesterdaySnapshot.followers : null,
            );
            const impressions = calculateDelta(
                todaySnapshot ? todaySnapshot.impressions : null,
                yesterdaySnapshot ? yesterdaySnapshot.impressions : null,
            );

            const [postsToday, postsThisWeek, postsBeforeToday, postsYesterday] = await Promise.all([
                this.pagesService.getPostsCapturedOn(pageId, date),
                this.getPostsInRange(pageId, weekAgo, date),
                this.pagesService.getPostsCapturedBefore(pageId, date),
                this.pagesService.getPostsCapturedOn(pageId, yesterday),
            ]);

            const followersFromSnapshot = todaySnapshot ? todaySnapshot.followers : 0;
            const todayEngagementRates = postsToday
                .map((p) => calculateEngagementRate(p.likes, p.comments, p.shares, p.views, followersFromSnapshot))
                .filter((r): r is number => r !== null);
            const todayEngagementRate = todayEngagementRates.length > 0
                ? todayEngagementRates.reduce((a, b) => a + b, 0) / todayEngagementRates.length
                : null;

            const last7DaysEngagementRates = postsThisWeek
                .map((p) => calculateEngagementRate(p.likes, p.comments, p.shares, p.views, followersFromSnapshot))
                .filter((r): r is number => r !== null);

            const baselineEngagementRate = last7DaysEngagementRates.length > 0
                ? last7DaysEngagementRates.reduce((a, b) => a + b, 0) / last7DaysEngagementRates.length
                : null;
            const engagementRate = calculateDelta(todayEngagementRate, baselineEngagementRate);
            const engagementAbs = calculateDelta(sumEngagementAbs(postsToday), sumEngagementAbs(postsYesterday));
            const postsCount = calculateDelta(postsToday.length, postsYesterday.length);

            const followersDeltaAbsLastDays = streakSnapshots
                .map((s, i) => (i === 0 ? null : s.followers - streakSnapshots[i - 1].followers))
                .filter((d): d is number => d !== null);

            const viewsBeforeToday = postsBeforeToday.map((p) => p.views).filter((v): v is number => v !== null);
            const pageAvgViews = viewsBeforeToday.length > 0
                ? viewsBeforeToday.reduce((a, b) => a + b, 0) / viewsBeforeToday.length
                : null;

            const alerts = detectAlerts({
                pageId,
                pageName,
                todayEngagementRate,
                last7DaysEngagementRates,
                followersDeltaAbsLastDays,
                postsToday: postsToday.map((p) => ({ platformPostId: p.platformPostId, views: p.views })),
                pageAvgViews,
                hasSnapshotToday: !!todaySnapshot,
            });
            allAlerts.push(...alerts);

            pagesMetrics.push({
                pageId,
                name: pageName,
                url: page.handleOrUrl,
                platform: page.platform,
                followers,
                impressions,
                engagementRate,
                engagementAbs,
                postsCount,
            });
        }

        const summary = buildDailyReportSummary(dateStr, pagesMetrics, allAlerts);

        await this.model.findOneAndUpdate(
            { date },
            { date, summaryJson: summary },
            { upsert: true, new: true },
        );

        return summary;
    }

    private async getPostsInRange(pageId: string, from: Date, to: Date) {
        const before = await this.pagesService.getPostsCapturedBefore(pageId, to);
        return before.filter((p) => p.capturedAt >= from);
    }

    async getLatest() {
        return this.model.findOne().sort({ date: -1 });
    }

    async getByDate(dateStr: string) {
        return this.model.findOne({ date: new Date(dateStr) });
    }

    async getHistory(fromStr: string, toStr: string) {
        return this.model.find({ date: { $gte: new Date(fromStr), $lte: new Date(toStr) } }).sort({ date: 1 });
    }

    async getRanking(metric: 'growth' | 'engagement', platform: string) {
        const latest = await this.getLatest();
        if (!latest) return [];
        let byPage: any[] = latest.summaryJson.by_page;
        if (platform && platform !== 'all') {
            byPage = byPage.filter((p) => p.platform === platform);
        }
        const sorted = [...byPage].sort((a, b) => {
            if (metric === 'growth') {
                return (b.followers.delta_pct ?? -Infinity) - (a.followers.delta_pct ?? -Infinity);
            }
            return (b.engagement_rate.value ?? -Infinity) - (a.engagement_rate.value ?? -Infinity);
        });
        return sorted;
    }
}
