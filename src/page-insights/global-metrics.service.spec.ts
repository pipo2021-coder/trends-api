import { Test, TestingModule } from '@nestjs/testing';
import { GlobalMetricsService } from './global-metrics.service';
import { DailyReportService } from './daily-report.service';
import { PagesService } from './pages.service';
import { MediaOutletsService } from './media-outlets.service';

describe('GlobalMetricsService', () => {
  let service: GlobalMetricsService;

  const metric = (value: number) => ({ value, delta_abs: 0, delta_pct: 0, trend: 'flat' as const });

  async function buildService(overrides: { dailyReportService?: any; pagesService?: any; mediaOutletsService?: any }) {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GlobalMetricsService,
        { provide: DailyReportService, useValue: overrides.dailyReportService ?? {} },
        { provide: PagesService, useValue: overrides.pagesService ?? {} },
        { provide: MediaOutletsService, useValue: overrides.mediaOutletsService ?? {} },
      ],
    }).compile();
    return module.get<GlobalMetricsService>(GlobalMetricsService);
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GlobalMetricsService,
        { provide: DailyReportService, useValue: {} },
        { provide: PagesService, useValue: {} },
        { provide: MediaOutletsService, useValue: {} },
      ],
    }).compile();

    service = module.get<GlobalMetricsService>(GlobalMetricsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('summary', () => {
    it('returns the latest report when no date is given', async () => {
      const scopedService = await buildService({
        dailyReportService: {
          getLatest: jest.fn().mockResolvedValue({ summaryJson: { date: '2026-07-05', global: {} } }),
        },
      });

      expect(await scopedService.summary()).toEqual({ date: '2026-07-05', global: {} });
    });

    it('uses the exact report when one exists for the requested date', async () => {
      const scopedService = await buildService({
        dailyReportService: {
          getByDate: jest.fn().mockResolvedValue({ summaryJson: { date: '2026-06-01', global: {} } }),
          getLatest: jest.fn(),
        },
      });

      const result = await scopedService.summary('2026-06-01');

      expect(result).toEqual({ date: '2026-06-01', global: {} });
    });

    // El cron genera el DailyReport de "hoy" recién cuando corre — hasta entonces, si el
    // date-picker queda en la fecha de hoy, no hay reporte con esa fecha exacta. Antes esto
    // devolvía null y tapaba TODA la vista ("Sin reporte para esta fecha"), incluyendo
    // posts_count, aunque el reporte de ayer tuviera datos perfectamente válidos.
    it('falls back to the latest report when there is no exact report for the requested date', async () => {
      const getByDate = jest.fn().mockResolvedValue(null);
      const getLatest = jest.fn().mockResolvedValue({ summaryJson: { date: '2026-07-05', global: {} } });
      const scopedService = await buildService({
        dailyReportService: { getByDate, getLatest },
      });

      const result = await scopedService.summary('2026-07-06');

      expect(getByDate).toHaveBeenCalledWith('2026-07-06');
      expect(result).toEqual({ date: '2026-07-05', global: {} });
    });

    it('returns null only when there is no report at all, not even a latest one', async () => {
      const scopedService = await buildService({
        dailyReportService: {
          getByDate: jest.fn().mockResolvedValue(null),
          getLatest: jest.fn().mockResolvedValue(null),
        },
      });

      expect(await scopedService.summary('2026-07-06')).toBeNull();
    });
  });

  describe('byRegion', () => {
    it('groups pages by region and nests a by_platform breakdown', async () => {
      const scopedService = await buildService({
        dailyReportService: {
          getLatest: jest.fn().mockResolvedValue({
            summaryJson: {
              by_page: [
                { page_id: 'p1', name: 'Página FB', platform: 'facebook', followers: metric(100), impressions: metric(1000), engagement_rate: metric(5), engagement_abs: metric(50) },
                { page_id: 'p2', name: 'Página TT', platform: 'tiktok', followers: metric(200), impressions: metric(2000), engagement_rate: metric(8), engagement_abs: metric(80) },
                { page_id: 'p3', name: 'Página FB Sur', platform: 'facebook', followers: metric(30), impressions: metric(300), engagement_rate: metric(2), engagement_abs: metric(10) },
              ],
            },
          }),
        },
        pagesService: {
          findByIds: jest.fn().mockResolvedValue([
            { _id: { toString: () => 'p1' }, mediaOutletId: { toString: () => 'o1' } },
            { _id: { toString: () => 'p2' }, mediaOutletId: { toString: () => 'o1' } },
            { _id: { toString: () => 'p3' }, mediaOutletId: { toString: () => 'o2' } },
          ]),
        },
        mediaOutletsService: {
          findByIds: jest.fn().mockResolvedValue([
            { _id: { toString: () => 'o1' }, region: 'La Paz' },
            { _id: { toString: () => 'o2' }, region: 'Santa Cruz' },
          ]),
        },
      });

      const result = await scopedService.byRegion();

      const laPaz = result.find((r: any) => r.region === 'La Paz');
      expect(laPaz.followers.value).toBe(300);
      expect(laPaz.by_platform.facebook.followers.value).toBe(100);
      expect(laPaz.by_platform.tiktok.followers.value).toBe(200);

      const santaCruz = result.find((r: any) => r.region === 'Santa Cruz');
      expect(santaCruz.followers.value).toBe(30);
      expect(santaCruz.by_platform.tiktok).toBeUndefined();
    });

    it('returns an empty array when there is no daily report yet', async () => {
      const scopedService = await buildService({
        dailyReportService: { getLatest: jest.fn().mockResolvedValue(null) },
      });

      expect(await scopedService.byRegion()).toEqual([]);
    });
  });

  describe('forecast', () => {
    it('builds followers/impressions series and forecasts 7 days ahead when there is enough history', async () => {
      const scopedService = await buildService({
        dailyReportService: {
          getHistory: jest.fn().mockResolvedValue([
            { summaryJson: { date: '2026-07-01', global: { followers: { value: 100 }, impressions: { value: 1000 } } } },
            { summaryJson: { date: '2026-07-02', global: { followers: { value: 110 }, impressions: { value: 1100 } } } },
            { summaryJson: { date: '2026-07-03', global: { followers: { value: 120 }, impressions: { value: 1200 } } } },
          ]),
        },
      });

      const result = await scopedService.forecast();

      expect(result.followers.history).toHaveLength(3);
      expect(result.followers.forecast).toHaveLength(7);
      expect(result.followers.forecast![0].value).toBeCloseTo(130);
      expect(result.impressions.forecast![0].value).toBeCloseTo(1300);
    });

    it('returns a null forecast but keeps the history when there are fewer than 3 data points', async () => {
      const scopedService = await buildService({
        dailyReportService: {
          getHistory: jest.fn().mockResolvedValue([
            { summaryJson: { date: '2026-07-01', global: { followers: { value: 100 }, impressions: { value: 1000 } } } },
          ]),
        },
      });

      const result = await scopedService.forecast();

      expect(result.followers.history).toHaveLength(1);
      expect(result.followers.forecast).toBeNull();
      expect(result.impressions.forecast).toBeNull();
    });
  });

  describe('topPostsByEngagement', () => {
    it('maps posts to the same shape as topPosts, resolving page name/platform', async () => {
      const scopedService = await buildService({
        pagesService: {
          getTopPostsByEngagement: jest.fn().mockResolvedValue([
            {
              _id: { toString: () => 'post-1' },
              pageId: { toString: () => 'p1' },
              platformPostId: 'ext-1',
              description: 'Un post con mucho engagement',
              views: 100,
              likes: 40,
              comments: 8,
              shares: 3,
              publishedAt: new Date('2026-07-01'),
              capturedAt: new Date('2026-07-04'),
            },
          ]),
          findByIds: jest.fn().mockResolvedValue([
            { _id: { toString: () => 'p1' }, name: 'Soy Paceño', handleOrUrl: 'soypaceno', platform: 'facebook' },
          ]),
        },
        mediaOutletsService: {
          findByIds: jest.fn().mockResolvedValue([]),
        },
      });

      const result = await scopedService.topPostsByEngagement('2026-06-27', '2026-07-04', '5');

      expect(result).toEqual([
        {
          postId: 'post-1',
          pageId: 'p1',
          pageName: 'Soy Paceño',
          pageAvatar: null,
          pageUrl: 'soypaceno',
          platform: 'facebook',
          platformPostId: 'ext-1',
          description: 'Un post con mucho engagement',
          permalinkUrl: null,
          views: 100,
          likes: 40,
          comments: 8,
          shares: 3,
          publishedAt: new Date('2026-07-01'),
          capturedAt: new Date('2026-07-04'),
        },
      ]);
    });
  });
});
