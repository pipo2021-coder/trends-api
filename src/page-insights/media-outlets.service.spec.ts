import { Test, TestingModule } from '@nestjs/testing';
import { MediaOutletsService } from './media-outlets.service';
import { DailyReportService } from './daily-report.service';
import { PagesService } from './pages.service';

describe('MediaOutletsService', () => {
  let service: MediaOutletsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaOutletsService,
        { provide: 'MediaOutletModel', useValue: {} },
        { provide: DailyReportService, useValue: {} },
        { provide: PagesService, useValue: {} },
      ],
    }).compile();

    service = module.get<MediaOutletsService>(MediaOutletsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('summary', () => {
    const metric = (value: number) => ({ value, delta_abs: 0, delta_pct: 0, trend: 'flat' as const });

    async function buildService(overrides: { dailyReportService?: any; pagesService?: any }) {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MediaOutletsService,
          { provide: 'MediaOutletModel', useValue: {} },
          { provide: DailyReportService, useValue: overrides.dailyReportService ?? {} },
          { provide: PagesService, useValue: overrides.pagesService ?? {} },
        ],
      }).compile();
      return module.get<MediaOutletsService>(MediaOutletsService);
    }

    const byPageEntry = {
      page_id: 'p1',
      platform: 'facebook',
      followers: metric(100),
      impressions: metric(1000),
      engagement_rate: metric(5),
      engagement_abs: metric(50),
    };

    // Mismo bug que en GlobalMetricsService.summary(): si no hay DailyReport exacto para la
    // fecha del date-picker (típicamente "hoy", antes de que corra el cron), no debe taparse
    // el summary entero — debe caer al último reporte generado.
    it('falls back to the latest report when there is no exact report for the requested date', async () => {
      const getByDate = jest.fn().mockResolvedValue(null);
      const getLatest = jest.fn().mockResolvedValue({
        summaryJson: { date: '2026-07-05', by_page: [byPageEntry] },
      });
      const scopedService = await buildService({
        dailyReportService: { getByDate, getLatest },
        pagesService: {
          findByMediaOutletId: jest.fn().mockResolvedValue([{ _id: { toString: () => 'p1' } }]),
        },
      });

      const result = await scopedService.summary('outlet-1', '2026-07-06');

      expect(getByDate).toHaveBeenCalledWith('2026-07-06');
      expect(result?.date).toBe('2026-07-05');
      expect(result?.aggregate.followers.value).toBe(100);
    });

    it('returns null only when there is no report at all, not even a latest one', async () => {
      const scopedService = await buildService({
        dailyReportService: {
          getByDate: jest.fn().mockResolvedValue(null),
          getLatest: jest.fn().mockResolvedValue(null),
        },
      });

      expect(await scopedService.summary('outlet-1', '2026-07-06')).toBeNull();
    });
  });
});
