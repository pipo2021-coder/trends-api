import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { PageInsightsReportsService, chunkArray } from './page-insights-reports.service';
import { DailyReportService } from './daily-report.service';
import { GlobalMetricsService } from './global-metrics.service';
import { NotificationsService } from '../notifications/notifications.service';

// Evita que renderReportPdf haga una llamada de red real a jsreport durante los tests — el
// cliente se mockea a nivel de módulo para devolver un PDF fake, mismo enfoque que necesitaría
// cualquier test de ReportsService.renderReportPdf (que hoy no tiene test propio).
jest.mock('@jsreport/nodejs-client', () => {
  return jest.fn(() => ({
    render: jest.fn().mockResolvedValue([Buffer.from('%PDF-fake')]),
  }));
});

describe('chunkArray', () => {
  it('splits an array into chunks of the given size, last chunk possibly smaller', () => {
    expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('returns an empty array for an empty input', () => {
    expect(chunkArray([], 3)).toEqual([]);
  });

  it('returns one chunk when size is larger than the array', () => {
    expect(chunkArray([1, 2], 10)).toEqual([[1, 2]]);
  });
});

describe('PageInsightsReportsService', () => {
  let service: PageInsightsReportsService;
  let dailyReportService: { getByDate: jest.Mock };
  let globalMetricsService: {
    history: jest.Mock;
    forecast: jest.Mock;
    topPosts: jest.Mock;
    topPostsByEngagement: jest.Mock;
    byRegion: jest.Mock;
  };
  let pageInsightsReportModel: { findOneAndUpdate: jest.Mock; findOne: jest.Mock; find: jest.Mock; findById: jest.Mock };

  beforeEach(async () => {
    dailyReportService = { getByDate: jest.fn() };
    globalMetricsService = {
      history: jest.fn(),
      forecast: jest.fn(),
      topPosts: jest.fn(),
      topPostsByEngagement: jest.fn(),
      byRegion: jest.fn(),
    };

    // Mock lean() for chainable query methods
    const createChainableQuery = (resolveValue: any = null) => ({
      sort: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(resolveValue),
      populate: jest.fn().mockReturnThis(),
    });

    pageInsightsReportModel = {
      findOneAndUpdate: jest.fn(),
      findOne: jest.fn().mockReturnValue(createChainableQuery()),
      find: jest.fn().mockReturnValue(createChainableQuery()),
      findById: jest.fn().mockReturnValue(createChainableQuery()),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PageInsightsReportsService,
        { provide: DailyReportService, useValue: dailyReportService },
        { provide: GlobalMetricsService, useValue: globalMetricsService },
        { provide: getModelToken('PageInsightsReport'), useValue: pageInsightsReportModel },
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue('http://fake-jsreport') } },
        { provide: NotificationsService, useValue: { sendMedia: jest.fn() } },
      ],
    }).compile();

    service = module.get<PageInsightsReportsService>(PageInsightsReportsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('buildAndSaveReport', () => {
    it('throws a clear error when there is no DailyReport for that date', async () => {
      dailyReportService.getByDate.mockResolvedValue(null);

      await expect(service.buildAndSaveReport('2026-07-04')).rejects.toThrow(
        'No existe DailyReport para 2026-07-04 — generarlo primero con generate-daily-report.',
      );
    });
  });

  describe('parseReport', () => {
    it('deserializes the 3 JSON-string fields', () => {
      const report: any = {
        topPostsEngagement: JSON.stringify([{ description: 'a' }]),
        topPostsViews: JSON.stringify([{ description: 'b' }]),
        byRegion: JSON.stringify([{ region: 'La Paz' }]),
        growthFollowersChart: 'data:image/png;base64,abc',
      };

      const parsed = service.parseReport(report);

      expect(parsed.topPostsEngagement).toEqual([{ description: 'a' }]);
      expect(parsed.topPostsViews).toEqual([{ description: 'b' }]);
      expect(parsed.byRegion).toEqual([{ region: 'La Paz' }]);
      expect(parsed.growthFollowersChart).toBe('data:image/png;base64,abc');
    });
  });

  describe('renderReportPdf', () => {
    it('builds the payload from DailyReport + PageInsightsReport and returns a PDF buffer', async () => {
      const fakeReport: any = {
        _id: { toString: () => 'report-1' },
        date: '2026-07-04',
        growthFollowersChart: 'data:image/png;base64,aaa',
        growthViewsChart: 'data:image/png;base64,bbb',
        growthEngagementChart: 'data:image/png;base64,ccc',
        growthPostsChart: 'data:image/png;base64,ddd',
        forecastFollowersChart: 'data:image/png;base64,eee',
        forecastImpressionsChart: 'data:image/png;base64,fff',
        topPostsEngagement: JSON.stringify([{ description: 'top eng', pageName: 'Soy Paceño', platform: 'facebook', likes: 40, comments: 8, shares: 3 }]),
        topPostsViews: JSON.stringify([{ description: 'top views', pageName: 'Radar Illimani', platform: 'tiktok', views: 279400, likes: 5091 }]),
        byRegion: JSON.stringify([{ region: 'La Paz', followers: { value: 14220, delta_pct: 15.1 }, engagement_rate: { value: 14.0 } }]),
        dailyReportId: {
          summaryJson: {
            date: '2026-07-04',
            global: { followers: { value: 25713, delta_pct: 18.4 }, impressions: { value: 4923 }, engagement_rate: { value: 14.0 }, posts_count: { value: 872 } },
            by_platform: {
              facebook: { followers: { value: 24606, delta_pct: 18.9 }, engagement_rate: { value: 25.3 }, posts_count: { value: 511 } },
            },
            by_page: [
              { page_id: 'p1', name: 'Soy Paceño', platform: 'facebook', followers: { value: 2942, delta_pct: 26.0, trend: 'up' }, engagement_rate: { value: 18.1 }, posts_count: { value: 11 } },
              { page_id: 'p2', name: 'Radar Illimani', platform: 'tiktok', followers: { value: 884, delta_pct: 9.8, trend: 'up' }, engagement_rate: { value: 3.9 }, posts_count: { value: 6 } },
            ],
          },
        },
      };
      const leanMock = jest.fn().mockResolvedValue(fakeReport);
      pageInsightsReportModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnValue({ lean: leanMock }),
        sort: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        lean: leanMock,
      });

      const result = await service.renderReportPdf('report-1');

      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(leanMock).toHaveBeenCalled();
    });

    it('calls .lean() on findById().populate() chain to avoid spreading Mongoose Documents', async () => {
      const leanMock = jest.fn().mockResolvedValue({});
      const populateMock = jest.fn().mockReturnValue({ lean: leanMock });
      pageInsightsReportModel.findById.mockReturnValue({ populate: populateMock });

      try {
        await service.renderReportPdf('report-1');
      } catch {
        // Expected to fail later in buildPayload, we only care about the query chain
      }

      expect(populateMock).toHaveBeenCalledWith('dailyReportId');
      expect(leanMock).toHaveBeenCalled();
    });
  });

  describe('getLatestReport', () => {
    it('calls .lean() to avoid spreading Mongoose Documents', async () => {
      const leanMock = jest.fn().mockResolvedValue({ date: '2026-07-04' });
      pageInsightsReportModel.findOne.mockReturnValue({
        sort: jest.fn().mockReturnValue({ lean: leanMock }),
        select: jest.fn().mockReturnThis(),
        lean: leanMock,
      });

      await service.getLatestReport();

      expect(leanMock).toHaveBeenCalled();
    });
  });

  describe('getReport', () => {
    it('calls .lean() to avoid spreading Mongoose Documents', async () => {
      const leanMock = jest.fn().mockResolvedValue({ _id: 'report-1', date: '2026-07-04' });
      pageInsightsReportModel.findById.mockReturnValue({
        lean: leanMock,
        sort: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
      });

      await service.getReport('report-1');

      expect(leanMock).toHaveBeenCalled();
    });
  });

  describe('getReportHistory', () => {
    it('calls .lean() to avoid spreading Mongoose Documents', async () => {
      const leanMock = jest.fn().mockResolvedValue([]);
      pageInsightsReportModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({ lean: leanMock }),
        }),
        lean: leanMock,
        select: jest.fn().mockReturnValue({ lean: leanMock }),
      });

      await service.getReportHistory();

      expect(leanMock).toHaveBeenCalled();
    });
  });
});
