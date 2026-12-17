export interface ForecastPoint {
    date: string;
    value: number;
    lower: number;
    upper: number;
}

const MIN_POINTS = 3;
const CONFIDENCE_Z = 1.96;

export function linearForecast(
    series: { date: string; value: number }[],
    daysAhead: number,
): ForecastPoint[] | null {
    const points = series.filter((p) => p.value !== null && p.value !== undefined);
    if (points.length < MIN_POINTS) return null;

    const n = points.length;
    const xs = points.map((_, i) => i);
    const ys = points.map((p) => p.value);

    const sumX = xs.reduce((a, b) => a + b, 0);
    const sumY = ys.reduce((a, b) => a + b, 0);
    const sumXY = xs.reduce((sum, x, i) => sum + x * ys[i], 0);
    const sumXX = xs.reduce((sum, x) => sum + x * x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    const residuals = xs.map((x, i) => ys[i] - (intercept + slope * x));
    const residualSumSq = residuals.reduce((sum, r) => sum + r * r, 0);
    const stdErr = Math.sqrt(residualSumSq / (n - 2));
    const band = CONFIDENCE_Z * stdErr;

    const lastDate = new Date(points[n - 1].date);
    const forecast: ForecastPoint[] = [];
    for (let i = 1; i <= daysAhead; i++) {
        const x = n - 1 + i;
        const value = intercept + slope * x;
        const date = new Date(lastDate);
        date.setUTCDate(date.getUTCDate() + i);
        forecast.push({
            date: date.toISOString().slice(0, 10),
            value,
            lower: Math.max(0, value - band),
            upper: value + band,
        });
    }
    return forecast;
}
