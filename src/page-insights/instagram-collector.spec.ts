import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';
import { InstagramCollector } from './instagram-collector';
import { PagesService } from './pages.service';
import { PlatformCredentialsService } from './platform-credentials.service';

describe('InstagramCollector', () => {
  let collector: InstagramCollector;
  let httpService: { get: jest.Mock };
  let pagesService: { findByMediaOutletId: jest.Mock };
  let platformCredentialsService: { getDecryptedToken: jest.Mock };

  const instagramPage: any = {
    _id: { toString: () => 'ig-page-1' },
    mediaOutletId: { toString: () => 'outlet-1' },
    externalId: '17841400000000000',
  };
  const facebookPage: any = {
    _id: { toString: () => 'fb-page-1' },
    platform: 'facebook',
  };

  beforeEach(async () => {
    httpService = { get: jest.fn() };
    pagesService = { findByMediaOutletId: jest.fn() };
    platformCredentialsService = { getDecryptedToken: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstagramCollector,
        { provide: HttpService, useValue: httpService },
        { provide: PagesService, useValue: pagesService },
        { provide: PlatformCredentialsService, useValue: platformCredentialsService },
      ],
    }).compile();

    collector = module.get<InstagramCollector>(InstagramCollector);
  });

  it('should be defined', () => {
    expect(collector).toBeDefined();
  });

  describe('collectProfile', () => {
    it('returns null without calling any API when externalId is missing', async () => {
      const result = await collector.collectProfile({ ...instagramPage, externalId: null });
      expect(result).toBeNull();
      expect(pagesService.findByMediaOutletId).not.toHaveBeenCalled();
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('returns null when there is no sibling Facebook page', async () => {
      pagesService.findByMediaOutletId.mockResolvedValue([]);
      const result = await collector.collectProfile(instagramPage);
      expect(result).toBeNull();
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('returns null when the sibling Facebook page has no saved credential', async () => {
      pagesService.findByMediaOutletId.mockResolvedValue([facebookPage]);
      platformCredentialsService.getDecryptedToken.mockResolvedValue(null);
      const result = await collector.collectProfile(instagramPage);
      expect(result).toBeNull();
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('resolves the token from the sibling Facebook page and maps the profile', async () => {
      pagesService.findByMediaOutletId.mockResolvedValue([facebookPage]);
      platformCredentialsService.getDecryptedToken.mockResolvedValue('token-abc');
      httpService.get.mockReturnValue(of({ data: { followers_count: 1500, media_count: 230 } }));

      const result = await collector.collectProfile(instagramPage);

      expect(pagesService.findByMediaOutletId).toHaveBeenCalledWith('outlet-1');
      expect(platformCredentialsService.getDecryptedToken).toHaveBeenCalledWith('fb-page-1', 'facebook');
      expect(result).toEqual({
        followers: 1500,
        impressions: null,
        reach: null,
        profileViews: null,
        engagedUsers: null,
        totalPosts: 230,
      });
    });
  });

  describe('collectPosts', () => {
    it('returns [] without calling any API when externalId is missing', async () => {
      const result = await collector.collectPosts({ ...instagramPage, externalId: null }, new Date());
      expect(result).toEqual([]);
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('maps media items to CollectedPost', async () => {
      pagesService.findByMediaOutletId.mockResolvedValue([facebookPage]);
      platformCredentialsService.getDecryptedToken.mockResolvedValue('token-abc');
      httpService.get.mockReturnValue(of({
        data: {
          data: [
            {
              id: 'media-1',
              caption: 'Una foto',
              timestamp: '2026-07-01T00:00:00+0000',
              media_type: 'IMAGE',
              permalink: 'https://instagram.com/p/media-1',
              like_count: 20,
              comments_count: 4,
            },
          ],
        },
      }));

      const result = await collector.collectPosts(instagramPage, new Date());

      expect(result).toEqual([
        {
          platformPostId: 'media-1',
          publishedAt: new Date('2026-07-01T00:00:00+0000'),
          impressions: null,
          reach: null,
          views: null,
          likes: 20,
          comments: 4,
          shares: null,
          saves: null,
          watchTimeAvg: null,
          description: 'Una foto',
          permalinkUrl: 'https://instagram.com/p/media-1',
        },
      ]);
    });
  });
});
