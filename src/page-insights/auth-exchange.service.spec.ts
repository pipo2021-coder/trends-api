import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AuthExchangeService } from './auth-exchange.service';
import { PagesService } from './pages.service';
import { PlatformCredentialsService } from './platform-credentials.service';

describe('AuthExchangeService', () => {
  let service: AuthExchangeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthExchangeService,
        { provide: HttpService, useValue: {} },
        { provide: ConfigService, useValue: {} },
        { provide: PagesService, useValue: {} },
        { provide: PlatformCredentialsService, useValue: {} },
      ],
    }).compile();

    service = module.get<AuthExchangeService>(AuthExchangeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
