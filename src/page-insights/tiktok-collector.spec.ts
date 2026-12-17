import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { TikTokCollector } from './tiktok-collector';

describe('TikTokCollector', () => {
  let collector: TikTokCollector;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TikTokCollector,
        { provide: HttpService, useValue: {} },
        { provide: ConfigService, useValue: {} },
      ],
    }).compile();

    collector = module.get<TikTokCollector>(TikTokCollector);
  });

  it('should be defined', () => {
    expect(collector).toBeDefined();
  });
});
