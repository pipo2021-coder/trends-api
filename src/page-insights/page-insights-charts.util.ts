import { Canvas } from 'skia-canvas';
import { ForecastPoint } from './forecast.util';
const echarts = require('echarts');

const PLATFORM_COLORS: Record<string, string> = {
    facebook: '#6B3FA0',
    instagram: '#B4700A',
    tiktok: '#1F6F5C',
};
const PLATFORM_LABELS: Record<string, string> = {
    facebook: 'Facebook',
    instagram: 'Instagram',
    tiktok: 'TikTok',
};
const PLATFORM_ORDER = ['facebook', 'instagram', 'tiktok'];

export interface GrowthHistoryPoint {
    date: string;
    by_platform: Record<string, {
        followers: { value: number | null };
        impressions: { value: number | null };
        engagement_rate: { value: number | null };
        posts_count: { value: number | null };
    }>;
}

export async function chartPlatformGrowth(
    history: GrowthHistoryPoint[],
    metricKey: 'followers' | 'impressions' | 'engagement_rate' | 'posts_count',
    title: string,
): Promise<string> {
    const width = 700;
    const height = 380;
    const canvas = new Canvas(width, height);
    const chart = echarts.init(canvas);

    const categories = history.map((h) => h.date);
    const series = PLATFORM_ORDER.map((platform) => ({
        name: PLATFORM_LABELS[platform],
        type: 'line',
        symbol: 'circle',
        symbolSize: 6,
        connectNulls: true,
        lineStyle: { width: 2, color: PLATFORM_COLORS[platform] },
        itemStyle: { color: PLATFORM_COLORS[platform] },
        data: history.map((h) => h.by_platform[platform]?.[metricKey]?.value ?? null),
    }));

    const option = {
        backgroundColor: '#ffffff',
        textStyle: { fontFamily: 'DejaVu Sans' },
        title: {
            text: title,
            left: 'center',
            top: 10,
            textStyle: { fontSize: 16, fontFamily: 'DejaVu Sans', fontWeight: '800', color: '#1a1a1a' },
        },
        legend: { top: 38, textStyle: { fontSize: 11, fontFamily: 'DejaVu Sans', fontWeight: 'bold' } },
        grid: { left: '8%', right: '5%', bottom: '10%', top: '22%', containLabel: true },
        xAxis: { type: 'category', data: categories, axisLabel: { fontSize: 10, fontFamily: 'DejaVu Sans' } },
        yAxis: { type: 'value', splitLine: { lineStyle: { type: 'dashed', color: '#ddd' } } },
        series,
    };

    chart.setOption(option);
    const base64 = await canvas.toDataURL('png');
    chart.dispose();
    return base64;
}

export async function chartForecast(
    history: { date: string; value: number }[],
    forecast: ForecastPoint[] | null,
    title: string,
): Promise<string> {
    const width = 700;
    const height = 380;
    const canvas = new Canvas(width, height);
    const chart = echarts.init(canvas);

    const historyCategories = history.map((h) => h.date);
    const forecastCategories = forecast ? forecast.map((f) => f.date) : [];
    const categories = historyCategories.concat(forecastCategories);

    const lastHistoryValue = history.length > 0 ? history[history.length - 1].value : null;
    const historyData: (number | null)[] = history.map((h) => h.value).concat(new Array(forecastCategories.length).fill(null));

    const series: any[] = [
        {
            name: 'Histórico',
            type: 'line',
            symbol: 'none',
            lineStyle: { width: 2, color: '#1A1A1A' },
            data: historyData,
        },
    ];

    if (forecast && forecast.length > 0 && history.length > 0) {
        const leadingNulls = new Array(history.length - 1).fill(null);
        const lowerData: (number | null)[] = leadingNulls.concat([lastHistoryValue], forecast.map((f) => f.lower));
        const bandData: (number | null)[] = leadingNulls.concat([0], forecast.map((f) => f.upper - f.lower));
        const forecastLineData: (number | null)[] = leadingNulls.concat([lastHistoryValue], forecast.map((f) => f.value));

        series.push(
            {
                name: 'Banda inferior',
                type: 'line',
                symbol: 'none',
                lineStyle: { opacity: 0 },
                stack: 'confidence-band',
                data: lowerData,
            },
            {
                name: 'Banda de confianza',
                type: 'line',
                symbol: 'none',
                lineStyle: { opacity: 0 },
                areaStyle: { color: '#6B3FA0', opacity: 0.12 },
                stack: 'confidence-band',
                data: bandData,
            },
            {
                name: 'Proyección',
                type: 'line',
                symbol: 'none',
                lineStyle: { width: 2, color: '#6B3FA0', type: 'dashed' },
                data: forecastLineData,
            },
        );
    }

    const option = {
        backgroundColor: '#ffffff',
        textStyle: { fontFamily: 'DejaVu Sans' },
        title: {
            text: title,
            left: 'center',
            top: 10,
            textStyle: { fontSize: 16, fontFamily: 'DejaVu Sans', fontWeight: '800', color: '#1a1a1a' },
        },
        legend: { show: false },
        grid: { left: '10%', right: '5%', bottom: '10%', top: '20%', containLabel: true },
        xAxis: { type: 'category', data: categories, axisLabel: { fontSize: 9, fontFamily: 'DejaVu Sans' } },
        yAxis: { type: 'value', splitLine: { lineStyle: { type: 'dashed', color: '#ddd' } } },
        series,
    };

    chart.setOption(option);
    const base64 = await canvas.toDataURL('png');
    chart.dispose();
    return base64;
}
