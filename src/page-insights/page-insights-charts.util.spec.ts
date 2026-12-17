import { chartPlatformGrowth, GrowthHistoryPoint, chartForecast } from './page-insights-charts.util';
import { ForecastPoint } from './forecast.util';

describe('chartPlatformGrowth', () => {
    const history: GrowthHistoryPoint[] = [
        {
            date: '2026-06-28',
            by_platform: {
                facebook: { followers: { value: 20800 }, impressions: { value: 58000 }, engagement_rate: { value: 22.1 }, posts_count: { value: 58 } },
                tiktok: { followers: { value: 795 }, impressions: { value: 12500 }, engagement_rate: { value: 3.2 }, posts_count: { value: 40 } },
            },
        },
        {
            date: '2026-07-04',
            by_platform: {
                facebook: { followers: { value: 24606 }, impressions: { value: 88000 }, engagement_rate: { value: 25.3 }, posts_count: { value: 74 } },
                tiktok: { followers: { value: 884 }, impressions: { value: 21400 }, engagement_rate: { value: 3.9 }, posts_count: { value: 52 } },
            },
        },
    ];

    it('returns a non-empty base64 PNG for a metric with data', async () => {
        const result = await chartPlatformGrowth(history, 'followers', 'Seguidores');
        expect(result).toMatch(/^data:image\/png;base64,/);
        expect(result.length).toBeGreaterThan(100);
    });

    it('does not throw when a platform is missing from every point (e.g. Instagram blocked)', async () => {
        const result = await chartPlatformGrowth(history, 'posts_count', 'Posts por día');
        expect(result).toMatch(/^data:image\/png;base64,/);
    });

    it('does not throw on an empty history array', async () => {
        const result = await chartPlatformGrowth([], 'engagement_rate', 'Engagement');
        expect(result).toMatch(/^data:image\/png;base64,/);
    });
});

describe('chartForecast', () => {
    const history = [
        { date: '2026-06-28', value: 20800 },
        { date: '2026-07-04', value: 24606 },
    ];
    const forecast: ForecastPoint[] = [
        { date: '2026-07-05', value: 25100, lower: 24680, upper: 25520 },
        { date: '2026-07-11', value: 27100, lower: 26680, upper: 27520 },
    ];

    it('returns a non-empty base64 PNG when a forecast is present', async () => {
        const result = await chartForecast(history, forecast, 'Seguidores totales');
        expect(result).toMatch(/^data:image\/png;base64,/);
    });

    it('does not throw when forecast is null (insufficient history)', async () => {
        const result = await chartForecast(history, null, 'Seguidores totales');
        expect(result).toMatch(/^data:image\/png;base64,/);
    });

    it('does not throw on an empty history array with a null forecast', async () => {
        const result = await chartForecast([], null, 'Seguidores totales');
        expect(result).toMatch(/^data:image\/png;base64,/);
    });
});
