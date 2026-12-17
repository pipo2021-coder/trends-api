import { Test, TestingModule } from '@nestjs/testing';
import { DailyReportService } from './daily-report.service';
import { PagesService } from './pages.service';

describe('DailyReportService', () => {
  let service: DailyReportService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DailyReportService,
        { provide: 'DailyReportModel', useValue: {} },
        { provide: 'MediaOutletModel', useValue: {} },
        { provide: PagesService, useValue: {} },
      ],
    }).compile();

    service = module.get<DailyReportService>(DailyReportService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
