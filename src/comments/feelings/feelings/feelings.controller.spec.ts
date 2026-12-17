import { Test, TestingModule } from '@nestjs/testing';
import { FeelingsController } from './feelings.controller';

describe('FeelingsController', () => {
  let controller: FeelingsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FeelingsController],
    }).compile();

    controller = module.get<FeelingsController>(FeelingsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
