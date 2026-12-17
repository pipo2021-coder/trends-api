export type Trend = 'up' | 'down' | 'flat';

export interface DeltaMetric {
    value: number | null;
    delta_abs: number | null;
    delta_pct: number | null;
    trend: Trend;
}

export function calculateDelta(current: number | null, previous: number | null): DeltaMetric {
    if (current === null) {
        return { value: null, delta_abs: null, delta_pct: null, trend: 'flat' };
    }
    if (previous === null) {
        return { value: current, delta_abs: null, delta_pct: null, trend: 'flat' };
    }
    const delta_abs = current - previous;
    const delta_pct = previous !== 0 ? (delta_abs / previous) * 100 : null;
    const trend: Trend = delta_abs > 0 ? 'up' : delta_abs < 0 ? 'down' : 'flat';
    return { value: current, delta_abs, delta_pct, trend };
}

export function calculateEngagementRate(
    likes: number | null,
    comments: number | null,
    shares: number | null,
    views: number | null,
    followers: number,
): number | null {
    const numerator = (likes || 0) + (comments || 0) + (shares || 0);
    const denominator = views !== null && views > 0 ? views : followers > 0 ? followers : 0;
    if (denominator === 0) return null;
    return (numerator / denominator) * 100;
}

export function sumEngagementAbs(posts: { likes: number | null; comments: number | null; shares: number | null }[]): number {
    return posts.reduce((sum, p) => sum + (p.likes || 0) + (p.comments || 0) + (p.shares || 0), 0);
}

export const SPIKE_MULTIPLIER = 2;
export const VIRAL_MULTIPLIER = 3;
export const FOLLOWER_DROP_STREAK_DAYS = 3;

export interface AlertInput {
    pageId: string;
    pageName: string;
    todayEngagementRate: number | null;
    last7DaysEngagementRates: number[];
    followersDeltaAbsLastDays: number[];
    postsToday: { platformPostId: string; views: number | null }[];
    pageAvgViews: number | null;
    hasSnapshotToday: boolean;
}

export interface Alert {
    type: 'spike' | 'drop' | 'viral' | 'missing_data';
    pageId: string;
    metric?: string;
    message: string;
}

export function detectAlerts(input: AlertInput): Alert[] {
    if (!input.hasSnapshotToday) {
        return [{
            type: 'missing_data',
            pageId: input.pageId,
            message: `${input.pageName}: no se recibió snapshot del día`,
        }];
    }

    const alerts: Alert[] = [];

    if (input.todayEngagementRate !== null && input.last7DaysEngagementRates.length > 0) {
        const avg = input.last7DaysEngagementRates.reduce((a, b) => a + b, 0) / input.last7DaysEngagementRates.length;
        if (avg > 0 && input.todayEngagementRate > avg * SPIKE_MULTIPLIER) {
            alerts.push({
                type: 'spike',
                pageId: input.pageId,
                metric: 'engagement_rate',
                message: `${input.pageName}: engagement ${Math.round((input.todayEngagementRate / avg - 1) * 100)}% por encima del promedio semanal`,
            });
        }
    }

    if (
        input.followersDeltaAbsLastDays.length >= FOLLOWER_DROP_STREAK_DAYS &&
        input.followersDeltaAbsLastDays.slice(-FOLLOWER_DROP_STREAK_DAYS).every((d) => d < 0)
    ) {
        alerts.push({
            type: 'drop',
            pageId: input.pageId,
            metric: 'followers',
            message: `${input.pageName}: pérdida de seguidores ${FOLLOWER_DROP_STREAK_DAYS} días seguidos`,
        });
    }

    if (input.pageAvgViews !== null && input.pageAvgViews > 0) {
        for (const post of input.postsToday) {
            if (post.views !== null && post.views > input.pageAvgViews * VIRAL_MULTIPLIER) {
                alerts.push({
                    type: 'viral',
                    pageId: input.pageId,
                    metric: 'views',
                    message: `${input.pageName}: post ${post.platformPostId} con views muy por encima del promedio histórico`,
                });
            }
        }
    }

    return alerts;
}

function previousValue(d: DeltaMetric): number {
    return d.delta_abs !== null ? (d.value as number) - d.delta_abs : (d.value as number);
}

export function sumDeltaMetrics(deltas: (DeltaMetric | null | undefined)[]): DeltaMetric {
    const withValue = deltas.filter((d): d is DeltaMetric => !!d && d.value !== null);
    if (withValue.length === 0) return { value: null, delta_abs: null, delta_pct: null, trend: 'flat' };
    const totalCurrent = withValue.reduce((sum, d) => sum + (d.value as number), 0);
    const totalPrevious = withValue.reduce((sum, d) => sum + previousValue(d), 0);
    const delta_abs = totalCurrent - totalPrevious;
    const delta_pct = totalPrevious > 0 ? (delta_abs / totalPrevious) * 100 : null;
    const trend: Trend = delta_abs > 0 ? 'up' : delta_abs < 0 ? 'down' : 'flat';
    return { value: totalCurrent, delta_abs, delta_pct, trend };
}

export function averageDeltaMetrics(deltas: (DeltaMetric | null | undefined)[]): DeltaMetric {
    const withValue = deltas.filter((d): d is DeltaMetric => !!d && d.value !== null);
    if (withValue.length === 0) return { value: null, delta_abs: null, delta_pct: null, trend: 'flat' };
    const avgCurrent = withValue.reduce((sum, d) => sum + (d.value as number), 0) / withValue.length;
    const avgPrevious = withValue.reduce((sum, d) => sum + previousValue(d), 0) / withValue.length;
    const delta_abs = avgCurrent - avgPrevious;
    const delta_pct = avgPrevious > 0 ? (delta_abs / avgPrevious) * 100 : avgPrevious === 0 && delta_abs === 0 ? 0 : null;
    const trend: Trend = delta_abs > 0 ? 'up' : delta_abs < 0 ? 'down' : 'flat';
    return { value: avgCurrent, delta_abs, delta_pct, trend };
}

export interface PageMetricsForSummary {
    pageId: string;
    name: string;
    url: string;
    platform: string;
    followers: DeltaMetric;
    impressions: DeltaMetric;
    engagementRate: DeltaMetric;
    engagementAbs: DeltaMetric;
    postsCount: DeltaMetric;
}

export interface DailyReportSummary {
    date: string;
    global: {
        followers: DeltaMetric;
        impressions: DeltaMetric;
        engagement_rate: DeltaMetric;
        engagement_abs: DeltaMetric;
        posts_count: DeltaMetric;
        top_growth_page: { page_id: string; name: string; delta_pct: number } | null;
        top_engagement_page: { page_id: string; name: string; engagement_rate: number } | null;
    };
    by_platform: Record<string, { followers: DeltaMetric; impressions: DeltaMetric; engagement_rate: DeltaMetric; engagement_abs: DeltaMetric; posts_count: DeltaMetric }>;
    by_page: Array<{ page_id: string; name: string; platform: string; followers: DeltaMetric; impressions: DeltaMetric; engagement_rate: DeltaMetric; engagement_abs: DeltaMetric; posts_count: DeltaMetric }>;
    alerts: Alert[];
}

function topGrowthPage(pages: PageMetricsForSummary[]) {
    const withPct = pages.filter((p) => p.followers.delta_pct !== null);
    if (withPct.length === 0) return null;
    const best = withPct.reduce((a, b) => ((b.followers.delta_pct as number) > (a.followers.delta_pct as number) ? b : a));
    return { page_id: best.pageId, name: best.name, delta_pct: best.followers.delta_pct as number };
}

function topEngagementPage(pages: PageMetricsForSummary[]) {
    const withRate = pages.filter((p) => p.engagementRate.value !== null);
    if (withRate.length === 0) return null;
    const best = withRate.reduce((a, b) => ((b.engagementRate.value as number) > (a.engagementRate.value as number) ? b : a));
    return { page_id: best.pageId, name: best.name, engagement_rate: best.engagementRate.value as number };
}

export function buildDailyReportSummary(date: string, pagesMetrics: PageMetricsForSummary[], alerts: Alert[]): DailyReportSummary {
    const byPlatform: Record<string, PageMetricsForSummary[]> = {};
    for (const p of pagesMetrics) {
        if (!byPlatform[p.platform]) byPlatform[p.platform] = [];
        byPlatform[p.platform].push(p);
    }

    const by_platform: DailyReportSummary['by_platform'] = {};
    for (const [platform, pages] of Object.entries(byPlatform)) {
        by_platform[platform] = {
            followers: sumDeltaMetrics(pages.map((p) => p.followers)),
            impressions: sumDeltaMetrics(pages.map((p) => p.impressions)),
            engagement_rate: averageDeltaMetrics(pages.map((p) => p.engagementRate)),
            engagement_abs: sumDeltaMetrics(pages.map((p) => p.engagementAbs)),
            posts_count: sumDeltaMetrics(pages.map((p) => p.postsCount)),
        };
    }

    return {
        date,
        global: {
            followers: sumDeltaMetrics(pagesMetrics.map((p) => p.followers)),
            impressions: sumDeltaMetrics(pagesMetrics.map((p) => p.impressions)),
            engagement_rate: averageDeltaMetrics(pagesMetrics.map((p) => p.engagementRate)),
            engagement_abs: sumDeltaMetrics(pagesMetrics.map((p) => p.engagementAbs)),
            posts_count: sumDeltaMetrics(pagesMetrics.map((p) => p.postsCount)),
            top_growth_page: topGrowthPage(pagesMetrics),
            top_engagement_page: topEngagementPage(pagesMetrics),
        },
        by_platform,
        by_page: pagesMetrics.map((p) => ({
            page_id: p.pageId, name: p.name, url: p.url, platform: p.platform,
            followers: p.followers, impressions: p.impressions, engagement_rate: p.engagementRate,
            engagement_abs: p.engagementAbs,
            posts_count: p.postsCount,
        })),
        alerts,
    };
}

export interface PageAggregateEntry {
    platform: string;
    followers: DeltaMetric;
    impressions: DeltaMetric;
    engagement_rate: DeltaMetric;
    engagement_abs: DeltaMetric;
}

export interface PlatformAggregate {
    followers: DeltaMetric;
    impressions: DeltaMetric;
    engagement_rate: DeltaMetric;
    engagement_abs: DeltaMetric;
}

export function summarizeByPage(byPage: PageAggregateEntry[]): { aggregate: PlatformAggregate; by_platform: Record<string, PlatformAggregate> } {
    const aggregate: PlatformAggregate = {
        followers: sumDeltaMetrics(byPage.map((p) => p.followers)),
        impressions: sumDeltaMetrics(byPage.map((p) => p.impressions)),
        engagement_rate: averageDeltaMetrics(byPage.map((p) => p.engagement_rate)),
        engagement_abs: sumDeltaMetrics(byPage.map((p) => p.engagement_abs)),
    };

    const grouped: Record<string, PageAggregateEntry[]> = {};
    for (const p of byPage) {
        if (!grouped[p.platform]) grouped[p.platform] = [];
        grouped[p.platform].push(p);
    }
    const by_platform: Record<string, PlatformAggregate> = {};
    for (const [platform, group] of Object.entries(grouped)) {
        by_platform[platform] = {
            followers: sumDeltaMetrics(group.map((p) => p.followers)),
            impressions: sumDeltaMetrics(group.map((p) => p.impressions)),
            engagement_rate: averageDeltaMetrics(group.map((p) => p.engagement_rate)),
            engagement_abs: sumDeltaMetrics(group.map((p) => p.engagement_abs)),
        };
    }

    return { aggregate, by_platform };
}
