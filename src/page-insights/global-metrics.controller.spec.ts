import { Test, TestingModule } from '@nestjs/testing';
import { GlobalMetricsController } from './global-metrics.controller';
import { GlobalMetricsService } from './global-metrics.service';

describe('GlobalMetricsController', () => {
  let controller: GlobalMetricsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GlobalMetricsController],
      providers: [{ provide: GlobalMetricsService, useValue: {} }],
    }).compile();

    controller = module.get<GlobalMetricsController>(GlobalMetricsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
