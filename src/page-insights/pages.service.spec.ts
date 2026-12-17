import { Test, TestingModule } from '@nestjs/testing';
import { PagesService } from './pages.service';

describe('PagesService', () => {
  let service: PagesService;
  let postMetricModel: { aggregate: jest.Mock };

  beforeEach(async () => {
    postMetricModel = { aggregate: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PagesService,
        { provide: 'PageModel', useValue: {} },
        { provide: 'DailySnapshotModel', useValue: {} },
        { provide: 'PostMetricModel', useValue: postMetricModel },
      ],
    }).compile();

    service = module.get<PagesService>(PagesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getTopPostsByEngagement', () => {
    it('sorts by likes+comments+shares via aggregation and dedupes by pageId+platformPostId', async () => {
      postMetricModel.aggregate.mockResolvedValue([
        { pageId: { toString: () => 'p1' }, platformPostId: 'post-1', likes: 100, comments: 20, shares: 5, views: 10 },
        { pageId: { toString: () => 'p1' }, platformPostId: 'post-1', likes: 100, comments: 20, shares: 5, views: 10 },
        { pageId: { toString: () => 'p2' }, platformPostId: 'post-2', likes: 10, comments: 1, shares: 0, views: 500 },
      ]);

      const from = new Date('2026-07-01');
      const to = new Date('2026-07-04');
      const result = await service.getTopPostsByEngagement(from, to, 10);

      expect(result).toHaveLength(2);
      expect(result[0].platformPostId).toBe('post-1');
      expect(result[1].platformPostId).toBe('post-2');

      const pipeline = postMetricModel.aggregate.mock.calls[0][0];
      expect(pipeline[0]).toEqual({ $match: { capturedAt: { $gte: from, $lte: to } } });
      expect(pipeline[1].$addFields.engagementAbs).toEqual({
        $add: [{ $ifNull: ['$likes', 0] }, { $ifNull: ['$comments', 0] }, { $ifNull: ['$shares', 0] }],
      });
      expect(pipeline[2]).toEqual({ $sort: { engagementAbs: -1 } });
      expect(pipeline[3]).toEqual({ $limit: 50 });
    });
  });
});
