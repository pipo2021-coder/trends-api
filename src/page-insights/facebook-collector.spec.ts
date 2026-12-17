import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';
import { FacebookCollector } from './facebook-collector';
import { PlatformCredentialsService } from './platform-credentials.service';

describe('FacebookCollector', () => {
  let collector: FacebookCollector;
  let httpService: { get: jest.Mock };
  let platformCredentialsService: { getDecryptedToken: jest.Mock };

  beforeEach(async () => {
    httpService = { get: jest.fn() };
    platformCredentialsService = { getDecryptedToken: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FacebookCollector,
        { provide: HttpService, useValue: httpService },
        { provide: PlatformCredentialsService, useValue: platformCredentialsService },
      ],
    }).compile();

    collector = module.get<FacebookCollector>(FacebookCollector);
  });

  it('should be defined', () => {
    expect(collector).toBeDefined();
  });

  describe('collectPosts', () => {
    const page: any = { _id: { toString: () => 'page-1' }, externalId: '123456' };

    it('merges views from /videos into the matching post from /posts', async () => {
      platformCredentialsService.getDecryptedToken.mockResolvedValue('token-abc');
      httpService.get.mockImplementation((url: string) => {
        if (url.includes('/videos')) {
          return of({
            data: {
              data: [
                { id: 'post-1', created_time: '2026-07-01T00:00:00+0000', views: 5000 },
              ],
            },
          });
        }
        return of({
          data: {
            data: [
              {
                id: 'post-1',
                message: 'Un video',
                created_time: '2026-07-01T00:00:00+0000',
                permalink_url: 'https://facebook.com/post-1',
                shares: { count: 3 },
                reactions: { summary: { total_count: 40 } },
                comments: { summary: { total_count: 8 } },
              },
              {
                id: 'post-2',
                message: 'Un post de texto',
                created_time: '2026-07-02T00:00:00+0000',
                permalink_url: 'https://facebook.com/post-2',
                reactions: { summary: { total_count: 10 } },
                comments: { summary: { total_count: 1 } },
              },
            ],
          },
        });
      });

      const posts = await collector.collectPosts(page, new Date());

      expect(posts).toHaveLength(2);
      expect(posts[0]).toEqual({
        platformPostId: 'post-1',
        publishedAt: new Date('2026-07-01T00:00:00+0000'),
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
      });
      expect(posts[1].views).toBeNull();
      expect(posts[1].shares).toBe(0);
    });

    it('returns [] without calling the API when the page has no externalId', async () => {
      const posts = await collector.collectPosts({ _id: { toString: () => 'page-2' }, externalId: null } as any, new Date());
      expect(posts).toEqual([]);
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('returns [] without calling the API when there is no saved credential', async () => {
      platformCredentialsService.getDecryptedToken.mockResolvedValue(null);
      const posts = await collector.collectPosts(page, new Date());
      expect(posts).toEqual([]);
      expect(httpService.get).not.toHaveBeenCalled();
    });
  });
});
