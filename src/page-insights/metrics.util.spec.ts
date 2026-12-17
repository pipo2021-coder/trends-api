import { calculateDelta, calculateEngagementRate, detectAlerts, AlertInput, summarizeByPage } from './metrics.util';
import { sumDeltaMetrics, averageDeltaMetrics, buildDailyReportSummary, PageMetricsForSummary, sumEngagementAbs } from './metrics.util';

describe('calculateDelta', () => {
    it('computes an upward delta', () => {
        expect(calculateDelta(110, 100)).toEqual({ value: 110, delta_abs: 10, delta_pct: 10, trend: 'up' });
    });

    it('computes a downward delta', () => {
        expect(calculateDelta(90, 100)).toEqual({ value: 90, delta_abs: -10, delta_pct: -10, trend: 'down' });
    });

    it('computes a flat delta', () => {
        expect(calculateDelta(100, 100)).toEqual({ value: 100, delta_abs: 0, delta_pct: 0, trend: 'flat' });
    });

    it('returns value with null delta when there is no previous snapshot', () => {
        expect(calculateDelta(50, null)).toEqual({ value: 50, delta_abs: null, delta_pct: null, trend: 'flat' });
    });

    it('returns nulls when current is null (metric not available)', () => {
        expect(calculateDelta(null, 100)).toEqual({ value: null, delta_abs: null, delta_pct: null, trend: 'flat' });
    });

    it('guards against division by zero when previous is 0', () => {
        expect(calculateDelta(10, 0)).toEqual({ value: 10, delta_abs: 10, delta_pct: null, trend: 'up' });
    });
});

describe('calculateEngagementRate', () => {
    it('uses views as the denominator when views are available', () => {
        expect(calculateEngagementRate(40, 8, 2, 1000, 500)).toBe(5);
    });

    it('falls back to followers when views are null', () => {
        expect(calculateEngagementRate(10, 0, 0, null, 200)).toBe(5);
    });

    it('returns null when there is no valid denominator', () => {
        expect(calculateEngagementRate(10, 0, 0, 0, 0)).toBeNull();
        expect(calculateEngagementRate(10, 0, 0, null, 0)).toBeNull();
    });
});

describe('sumEngagementAbs', () => {
    it('sums likes, comments and shares across posts', () => {
        expect(sumEngagementAbs([
            { likes: 40, comments: 8, shares: 2 },
            { likes: 10, comments: 1, shares: 0 },
        ])).toBe(61);
    });

    it('treats null fields as zero', () => {
        expect(sumEngagementAbs([{ likes: null, comments: 5, shares: null }])).toBe(5);
    });

    it('returns 0 for an empty list', () => {
        expect(sumEngagementAbs([])).toBe(0);
    });
});

function baseAlertInput(overrides: Partial<AlertInput> = {}): AlertInput {
    return {
        pageId: 'page-1',
        pageName: 'Soy Paceño',
        todayEngagementRate: null,
        last7DaysEngagementRates: [],
        followersDeltaAbsLastDays: [],
        postsToday: [],
        pageAvgViews: null,
        hasSnapshotToday: true,
        ...overrides,
    };
}

describe('detectAlerts', () => {
    it('flags missing_data and skips other checks when there is no snapshot today', () => {
        const alerts = detectAlerts(baseAlertInput({ hasSnapshotToday: false }));
        expect(alerts).toEqual([
            { type: 'missing_data', pageId: 'page-1', message: 'Soy Paceño: no se recibió snapshot del día' },
        ]);
    });

    it('flags a spike when today\'s engagement rate is more than 2x the 7-day average', () => {
        const alerts = detectAlerts(baseAlertInput({
            todayEngagementRate: 10,
            last7DaysEngagementRates: [2, 3, 2.5, 3, 2],
        }));
        expect(alerts).toContainEqual({
            type: 'spike', pageId: 'page-1', metric: 'engagement_rate',
            message: 'Soy Paceño: engagement 300% por encima del promedio semanal',
        });
    });

    it('does not flag a spike when engagement rate is within 2x the average', () => {
        const alerts = detectAlerts(baseAlertInput({
            todayEngagementRate: 4,
            last7DaysEngagementRates: [2, 3, 2.5, 3, 2],
        }));
        expect(alerts.some(a => a.type === 'spike')).toBe(false);
    });

    it('flags a follower drop after 3 consecutive negative days', () => {
        const alerts = detectAlerts(baseAlertInput({ followersDeltaAbsLastDays: [-5, -3, -2] }));
        expect(alerts).toContainEqual({
            type: 'drop', pageId: 'page-1', metric: 'followers',
            message: 'Soy Paceño: pérdida de seguidores 3 días seguidos',
        });
    });

    it('does not flag a drop if the streak is broken', () => {
        const alerts = detectAlerts(baseAlertInput({ followersDeltaAbsLastDays: [-5, 3, -2] }));
        expect(alerts.some(a => a.type === 'drop')).toBe(false);
    });

    it('flags a viral post when views are more than 3x the page average', () => {
        const alerts = detectAlerts(baseAlertInput({
            pageAvgViews: 1000,
            postsToday: [{ platformPostId: 'abc', views: 5000 }],
        }));
        expect(alerts).toContainEqual({
            type: 'viral', pageId: 'page-1', metric: 'views',
            message: 'Soy Paceño: post abc con views muy por encima del promedio histórico',
        });
    });

    it('does not flag viral when views are within 3x the average', () => {
        const alerts = detectAlerts(baseAlertInput({
            pageAvgViews: 1000,
            postsToday: [{ platformPostId: 'abc', views: 2000 }],
        }));
        expect(alerts.some(a => a.type === 'viral')).toBe(false);
    });

    it('returns no alerts for an unremarkable day', () => {
        expect(detectAlerts(baseAlertInput())).toEqual([]);
    });
});

describe('sumDeltaMetrics', () => {
    it('sums current and previous values across pages to derive an aggregate delta', () => {
        const result = sumDeltaMetrics([
            { value: 110, delta_abs: 10, delta_pct: 10, trend: 'up' },
            { value: 220, delta_abs: 20, delta_pct: 10, trend: 'up' },
        ]);
        expect(result).toEqual({ value: 330, delta_abs: 30, delta_pct: 10, trend: 'up' });
    });

    it('treats entries with no known previous value as unchanged, not zero', () => {
        const result = sumDeltaMetrics([
            { value: 50, delta_abs: null, delta_pct: null, trend: 'flat' },
            { value: 150, delta_abs: 50, delta_pct: 50, trend: 'up' },
        ]);
        expect(result.value).toBe(200);
        expect(result.delta_abs).toBe(50);
        expect(result.delta_pct).toBeCloseTo(33.33, 1);
    });

    it('returns nulls for an empty list', () => {
        expect(sumDeltaMetrics([])).toEqual({ value: null, delta_abs: null, delta_pct: null, trend: 'flat' });
    });

    it('tolerates missing (undefined) entries without throwing, e.g. from documents predating a new metric field', () => {
        expect(sumDeltaMetrics([
            { value: 120, delta_abs: 20, delta_pct: 20, trend: 'up' },
            undefined as any,
        ])).toEqual({ value: 120, delta_abs: 20, delta_pct: 20, trend: 'up' });
    });
});

describe('averageDeltaMetrics', () => {
    it('averages values (does not sum) since this is meant for rates', () => {
        const result = averageDeltaMetrics([
            { value: 5, delta_abs: 1, delta_pct: 25, trend: 'up' },
            { value: 7, delta_abs: -1, delta_pct: -12.5, trend: 'down' },
        ]);
        expect(result).toEqual({ value: 6, delta_abs: 0, delta_pct: 0, trend: 'flat' });
    });

    it('returns nulls when every value is null', () => {
        const result = averageDeltaMetrics([
            { value: null, delta_abs: null, delta_pct: null, trend: 'flat' },
        ]);
        expect(result).toEqual({ value: null, delta_abs: null, delta_pct: null, trend: 'flat' });
    });

    it('tolerates missing (undefined) entries without throwing, e.g. from documents predating a new metric field', () => {
        expect(averageDeltaMetrics([
            { value: 5, delta_abs: 1, delta_pct: 25, trend: 'up' },
            undefined as any,
        ])).toEqual({ value: 5, delta_abs: 1, delta_pct: 25, trend: 'up' });
    });
});

describe('buildDailyReportSummary', () => {
    const pages: PageMetricsForSummary[] = [
        {
            pageId: 'p1', name: 'Soy Paceño', platform: 'facebook',
            followers: { value: 2822, delta_abs: 22, delta_pct: 0.79, trend: 'up' },
            impressions: { value: 273300, delta_abs: 1000, delta_pct: 0.37, trend: 'up' },
            engagementRate: { value: 5, delta_abs: 1, delta_pct: 25, trend: 'up' },
            engagementAbs: { value: 300, delta_abs: 20, delta_pct: 7.14, trend: 'up' },
            postsCount: { value: 4, delta_abs: 1, delta_pct: 33.3, trend: 'up' },
        },
        {
            pageId: 'p2', name: 'Radar Illimani', platform: 'facebook',
            followers: { value: 714, delta_abs: -6, delta_pct: -0.83, trend: 'down' },
            impressions: { value: 351800, delta_abs: 800, delta_pct: 0.23, trend: 'up' },
            engagementRate: { value: 8, delta_abs: 0, delta_pct: 0, trend: 'flat' },
            engagementAbs: { value: 150, delta_abs: -10, delta_pct: -6.25, trend: 'down' },
            postsCount: { value: 2, delta_abs: 0, delta_pct: 0, trend: 'flat' },
        },
        {
            pageId: 'p3', name: 'Noticiero Millenials', platform: 'tiktok',
            followers: { value: 16, delta_abs: 1, delta_pct: 6.67, trend: 'up' },
            impressions: { value: 151, delta_abs: 5, delta_pct: 3.42, trend: 'up' },
            engagementRate: { value: 2, delta_abs: 0.5, delta_pct: 33.3, trend: 'up' },
            engagementAbs: { value: 12, delta_abs: 2, delta_pct: 20, trend: 'up' },
            postsCount: { value: 1, delta_abs: 1, delta_pct: null, trend: 'up' },
        },
    ];
    const alerts = [{ type: 'drop' as const, pageId: 'p2', metric: 'followers', message: 'test alert' }];

    it('builds global totals across every page', () => {
        const summary = buildDailyReportSummary('2026-07-03', pages, alerts);
        expect(summary.date).toBe('2026-07-03');
        expect(summary.global.followers.value).toBe(2822 + 714 + 16);
    });

    it('groups by_platform correctly', () => {
        const summary = buildDailyReportSummary('2026-07-03', pages, alerts);
        expect(Object.keys(summary.by_platform).sort()).toEqual(['facebook', 'tiktok']);
        expect(summary.by_platform.facebook.followers.value).toBe(2822 + 714);
        expect(summary.by_platform.tiktok.followers.value).toBe(16);
    });

    it('picks the page with the highest follower delta_pct as top_growth_page', () => {
        const summary = buildDailyReportSummary('2026-07-03', pages, alerts);
        expect(summary.global.top_growth_page).toEqual({ page_id: 'p3', name: 'Noticiero Millenials', delta_pct: 6.67 });
    });

    it('picks the page with the highest engagement rate as top_engagement_page', () => {
        const summary = buildDailyReportSummary('2026-07-03', pages, alerts);
        expect(summary.global.top_engagement_page).toEqual({ page_id: 'p2', name: 'Radar Illimani', engagement_rate: 8 });
    });

    it('carries by_page and alerts through unchanged', () => {
        const summary = buildDailyReportSummary('2026-07-03', pages, alerts);
        expect(summary.by_page).toHaveLength(3);
        expect(summary.by_page[0]).toEqual({
            page_id: 'p1', name: 'Soy Paceño', platform: 'facebook',
            followers: pages[0].followers, impressions: pages[0].impressions, engagement_rate: pages[0].engagementRate,
            engagement_abs: pages[0].engagementAbs,
            posts_count: pages[0].postsCount,
        });
        expect(summary.alerts).toEqual(alerts);
    });

    it('sums engagement_abs across every page for the global total', () => {
        const summary = buildDailyReportSummary('2026-07-03', pages, alerts);
        expect(summary.global.engagement_abs.value).toBe(300 + 150 + 12);
    });

    it('sums engagement_abs by platform', () => {
        const summary = buildDailyReportSummary('2026-07-03', pages, alerts);
        expect(summary.by_platform.facebook.engagement_abs.value).toBe(300 + 150);
        expect(summary.by_platform.tiktok.engagement_abs.value).toBe(12);
    });

    it('sums posts_count across every page and by platform', () => {
        const summary = buildDailyReportSummary('2026-07-03', pages, alerts);
        expect(summary.global.posts_count.value).toBe(4 + 2 + 1);
        expect(summary.by_platform.facebook.posts_count.value).toBe(4 + 2);
        expect(summary.by_platform.tiktok.posts_count.value).toBe(1);
    });
});

describe('summarizeByPage', () => {
    const metric = (value: number) => ({ value, delta_abs: 0, delta_pct: 0, trend: 'flat' as const });

    it('aggregates across all pages and groups by platform', () => {
        const byPage = [
            { platform: 'facebook', followers: metric(100), impressions: metric(1000), engagement_rate: metric(5), engagement_abs: metric(50) },
            { platform: 'facebook', followers: metric(50), impressions: metric(500), engagement_rate: metric(3), engagement_abs: metric(20) },
            { platform: 'tiktok', followers: metric(200), impressions: metric(2000), engagement_rate: metric(8), engagement_abs: metric(80) },
        ];

        const result = summarizeByPage(byPage);

        expect(result.aggregate.followers.value).toBe(350);
        expect(result.by_platform.facebook.followers.value).toBe(150);
        expect(result.by_platform.tiktok.followers.value).toBe(200);
        expect(Object.keys(result.by_platform).sort()).toEqual(['facebook', 'tiktok']);
    });

    it('returns an empty by_platform map for an empty input', () => {
        const result = summarizeByPage([]);
        expect(result.aggregate.followers).toEqual({ value: null, delta_abs: null, delta_pct: null, trend: 'flat' });
        expect(result.by_platform).toEqual({});
    });
});
