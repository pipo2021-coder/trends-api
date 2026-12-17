import { Test, TestingModule } from '@nestjs/testing';
import { AuthExchangeController } from './auth-exchange.controller';
import { AuthExchangeService } from './auth-exchange.service';

describe('AuthExchangeController', () => {
  let controller: AuthExchangeController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthExchangeController],
      providers: [{ provide: AuthExchangeService, useValue: {} }],
    }).compile();

    controller = module.get<AuthExchangeController>(AuthExchangeController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
