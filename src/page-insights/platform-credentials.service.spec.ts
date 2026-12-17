import { Test, TestingModule } from '@nestjs/testing';
import { PlatformCredentialsService } from './platform-credentials.service';

describe('PlatformCredentialsService', () => {
  let service: PlatformCredentialsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformCredentialsService,
        { provide: 'PlatformCredentialModel', useValue: {} },
      ],
    }).compile();

    service = module.get<PlatformCredentialsService>(PlatformCredentialsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
