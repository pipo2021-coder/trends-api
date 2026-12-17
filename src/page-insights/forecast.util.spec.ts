import { linearForecast } from './forecast.util';

describe('linearForecast', () => {
    it('returns null when there are fewer than 3 data points', () => {
        const series = [
            { date: '2026-07-01', value: 100 },
            { date: '2026-07-02', value: 110 },
        ];
        expect(linearForecast(series, 7)).toBeNull();
    });

    it('projects a perfect linear trend with a near-zero band', () => {
        const series = [
            { date: '2026-07-01', value: 100 },
            { date: '2026-07-02', value: 110 },
            { date: '2026-07-03', value: 120 },
            { date: '2026-07-04', value: 130 },
        ];
        const forecast = linearForecast(series, 3);

        expect(forecast).not.toBeNull();
        expect(forecast).toHaveLength(3);
        expect(forecast![0].value).toBeCloseTo(140);
        expect(forecast![1].value).toBeCloseTo(150);
        expect(forecast![2].value).toBeCloseTo(160);
        expect(forecast![0].upper - forecast![0].lower).toBeCloseTo(0, 5);
        expect(forecast![0].date).toBe('2026-07-05');
        expect(forecast![2].date).toBe('2026-07-07');
    });

    it('widens the band when the series is noisy', () => {
        const series = [
            { date: '2026-07-01', value: 100 },
            { date: '2026-07-02', value: 140 },
            { date: '2026-07-03', value: 90 },
            { date: '2026-07-04', value: 150 },
        ];
        const forecast = linearForecast(series, 1);
        expect(forecast![0].upper - forecast![0].lower).toBeGreaterThan(10);
    });

    it('never returns a negative lower bound', () => {
        const series = [
            { date: '2026-07-01', value: 5 },
            { date: '2026-07-02', value: 3 },
            { date: '2026-07-03', value: 1 },
        ];
        const forecast = linearForecast(series, 2);
        for (const point of forecast!) {
            expect(point.lower).toBeGreaterThanOrEqual(0);
        }
    });
});
