import { Test, TestingModule } from '@nestjs/testing';
import { MediaOutletsController } from './media-outlets.controller';
import { MediaOutletsService } from './media-outlets.service';

describe('MediaOutletsController', () => {
  let controller: MediaOutletsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MediaOutletsController],
      providers: [{ provide: MediaOutletsService, useValue: {} }],
    }).compile();

    controller = module.get<MediaOutletsController>(MediaOutletsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
