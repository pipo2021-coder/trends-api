import { Test, TestingModule } from '@nestjs/testing';
import { CollectorService } from './collector.service';
import { PagesService } from './pages.service';
import { FacebookCollector } from './facebook-collector';
import { TikTokCollector } from './tiktok-collector';
import { InstagramCollector } from './instagram-collector';

describe('CollectorService', () => {
  let service: CollectorService;
  let pagesService: { findActive: jest.Mock; recordSnapshot: jest.Mock; recordPost: jest.Mock; update: jest.Mock };
  let facebookCollector: { collectProfile: jest.Mock; collectPosts: jest.Mock };
  let tiktokCollector: { collectProfile: jest.Mock; collectPosts: jest.Mock };
  let instagramCollector: { collectProfile: jest.Mock; collectPosts: jest.Mock };

  beforeEach(async () => {
    pagesService = {
      findActive: jest.fn(),
      recordSnapshot: jest.fn(),
      recordPost: jest.fn(),
      update: jest.fn(),
    };
    facebookCollector = { collectProfile: jest.fn(), collectPosts: jest.fn().mockResolvedValue([]) };
    tiktokCollector = { collectProfile: jest.fn(), collectPosts: jest.fn() };
    instagramCollector = { collectProfile: jest.fn(), collectPosts: jest.fn().mockResolvedValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CollectorService,
        { provide: PagesService, useValue: pagesService },
        { provide: FacebookCollector, useValue: facebookCollector },
        { provide: TikTokCollector, useValue: tiktokCollector },
        { provide: InstagramCollector, useValue: instagramCollector },
      ],
    }).compile();

    service = module.get<CollectorService>(CollectorService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('collectDailyFacebook', () => {
    const page = { _id: { toString: () => 'page-1' }, platform: 'facebook' };

    it('marks the page lastSyncStatus ok on a successful collection', async () => {
      pagesService.findActive.mockResolvedValue([page]);
      facebookCollector.collectProfile.mockResolvedValue({
        followers: 100,
        impressions: 200,
        reach: 50,
        profileViews: 10,
        engagedUsers: 5,
        totalPosts: 3,
      });

      const result = await service.collectDailyFacebook();

      expect(result).toEqual({ succeeded: 1, failed: [] });
      expect(pagesService.update).toHaveBeenCalledWith('page-1', {
        lastSyncStatus: 'ok',
        lastSyncAt: expect.any(Date),
        lastSyncError: null,
      });
    });

    it('marks the page lastSyncStatus error after exhausting retries', async () => {
      jest.useFakeTimers();
      pagesService.findActive.mockResolvedValue([page]);
      facebookCollector.collectProfile.mockRejectedValue(new Error('Facebook API caída'));

      const promise = service.collectDailyFacebook();
      await jest.runAllTimersAsync();
      const result = await promise;

      expect(result).toEqual({ succeeded: 0, failed: ['page-1'] });
      expect(pagesService.update).toHaveBeenCalledWith('page-1', {
        lastSyncStatus: 'error',
        lastSyncAt: expect.any(Date),
        lastSyncError: 'Facebook API caída',
      });
    });

    it('records each collected post via pagesService.recordPost', async () => {
      pagesService.findActive.mockResolvedValue([page]);
      facebookCollector.collectProfile.mockResolvedValue({
        followers: 100, impressions: 200, reach: 50, profileViews: 10, engagedUsers: 5, totalPosts: 3,
      });
      facebookCollector.collectPosts.mockResolvedValue([
        {
          platformPostId: 'post-1',
          publishedAt: new Date('2026-07-01T00:00:00Z'),
          impressions: null,
          reach: null,
          views: 5000,
          likes: 40,
          comments: 8,
          shares: 3,
          saves: null,
          watchTimeAvg: null,
          description: 'Un video',
          permalinkUrl: 'https://facebook.com/post-1',
        },
      ]);

      await service.collectDailyFacebook();

      expect(pagesService.recordPost).toHaveBeenCalledWith('page-1', {
        platformPostId: 'post-1',
        publishedAt: new Date('2026-07-01T00:00:00Z'),
        impressions: null,
        reach: null,
        views: 5000,
        likes: 40,
        comments: 8,
        shares: 3,
        saves: null,
        watchTimeAvg: null,
        description: 'Un video',
        permalinkUrl: 'https://facebook.com/post-1',
        source: 'api',
        capturedAt: expect.any(Date),
      });
    });

    it('does not call recordPost when there are no posts', async () => {
      pagesService.findActive.mockResolvedValue([page]);
      facebookCollector.collectProfile.mockResolvedValue({
        followers: 100, impressions: 200, reach: 50, profileViews: 10, engagedUsers: 5, totalPosts: 3,
      });
      facebookCollector.collectPosts.mockResolvedValue([]);

      await service.collectDailyFacebook();

      expect(pagesService.recordPost).not.toHaveBeenCalled();
    });
  });

  describe('collectDailyTikTok', () => {
    const page = { _id: { toString: () => 'page-tt-1' }, platform: 'tiktok' };

    it('marks the page lastSyncStatus ok on a successful collection', async () => {
      pagesService.findActive.mockResolvedValue([page]);
      tiktokCollector.collectProfile.mockResolvedValue({
        followers: 500,
        totalLikesProfile: 1000,
        impressions: 300,
        reach: 100,
        profileViews: 20,
        engagedUsers: 15,
        totalPosts: 40,
      });
      tiktokCollector.collectPosts.mockResolvedValue([]);

      jest.useFakeTimers();
      const promise = service.collectDailyTikTok();
      await jest.runAllTimersAsync();
      const result = await promise;

      expect(result).toEqual({ succeeded: 1, failed: [], aborted: false });
      expect(pagesService.update).toHaveBeenCalledWith('page-tt-1', {
        lastSyncStatus: 'ok',
        lastSyncAt: expect.any(Date),
        lastSyncError: null,
      });
    });

    it('marks the page lastSyncStatus error on a 404 without retrying', async () => {
      pagesService.findActive.mockResolvedValue([page]);
      const notFound: any = new Error('perfil no encontrado');
      notFound.response = { status: 404 };
      tiktokCollector.collectProfile.mockRejectedValue(notFound);

      jest.useFakeTimers();
      const promise = service.collectDailyTikTok();
      await jest.runAllTimersAsync();
      const result = await promise;

      expect(result).toEqual({ succeeded: 0, failed: ['page-tt-1'], aborted: false });
      expect(tiktokCollector.collectProfile).toHaveBeenCalledTimes(1);
      expect(pagesService.update).toHaveBeenCalledWith('page-tt-1', {
        lastSyncStatus: 'error',
        lastSyncAt: expect.any(Date),
        lastSyncError: 'perfil no encontrado',
      });
    });

    it('marks the page lastSyncStatus error after exhausting retries on an unknown error', async () => {
      pagesService.findActive.mockResolvedValue([page]);
      tiktokCollector.collectProfile.mockRejectedValue(new Error('timeout raro'));

      jest.useFakeTimers();
      const promise = service.collectDailyTikTok();
      await jest.runAllTimersAsync();
      const result = await promise;

      expect(result).toEqual({ succeeded: 0, failed: ['page-tt-1'], aborted: false });
      expect(pagesService.update).toHaveBeenCalledWith('page-tt-1', {
        lastSyncStatus: 'error',
        lastSyncAt: expect.any(Date),
        lastSyncError: 'timeout raro',
      });
    });

    it('does not touch lastSyncStatus when the TikTok scraper is down (aborted)', async () => {
      pagesService.findActive.mockResolvedValue([page]);
      const refused: any = new Error('connect ECONNREFUSED');
      refused.code = 'ECONNREFUSED';
      tiktokCollector.collectProfile.mockRejectedValue(refused);

      const result = await service.collectDailyTikTok();

      expect(result).toEqual({ succeeded: 0, failed: [], aborted: true });
      expect(pagesService.update).not.toHaveBeenCalled();
    });
  });

  describe('collectDailyInstagram', () => {
    const page = { _id: { toString: () => 'ig-page-1' }, platform: 'instagram' };

    it('marks the page lastSyncStatus ok on a successful collection', async () => {
      pagesService.findActive.mockResolvedValue([page]);
      instagramCollector.collectProfile.mockResolvedValue({
        followers: 1500, impressions: null, reach: null, profileViews: null, engagedUsers: null, totalPosts: 230,
      });

      const result = await service.collectDailyInstagram();

      expect(result).toEqual({ succeeded: 1, failed: [] });
      expect(pagesService.update).toHaveBeenCalledWith('ig-page-1', {
        lastSyncStatus: 'ok',
        lastSyncAt: expect.any(Date),
        lastSyncError: null,
      });
    });

    it('marks the page lastSyncStatus error after exhausting retries (e.g. missing externalId)', async () => {
      jest.useFakeTimers();
      pagesService.findActive.mockResolvedValue([page]);
      instagramCollector.collectProfile.mockResolvedValue(null);

      const promise = service.collectDailyInstagram();
      await jest.runAllTimersAsync();
      const result = await promise;

      expect(result).toEqual({ succeeded: 0, failed: ['ig-page-1'] });
      expect(pagesService.update).toHaveBeenCalledWith('ig-page-1', {
        lastSyncStatus: 'error',
        lastSyncAt: expect.any(Date),
        lastSyncError: 'Collector devolvió null (sin credencial guardada o sin externalId)',
      });
    });
  });
});
