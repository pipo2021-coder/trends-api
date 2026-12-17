import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HttpModule } from '@nestjs/axios';
import { mediaOutletSchema } from './media-outlet.schema';
import { pageSchema } from './page.schema';
import { dailySnapshotSchema } from './daily-snapshot.schema';
import { postMetricSchema } from './post-metric.schema';
import { dailyReportSchema } from './daily-report.schema';
import { platformCredentialSchema } from './platform-credential.schema';
import { pageInsightsReportSchema } from './page-insights-report.schema';
import { MediaOutletsService } from './media-outlets.service';
import { MediaOutletsController } from './media-outlets.controller';
import { PagesService } from './pages.service';
import { PagesController } from './pages.controller';
import { DailyReportService } from './daily-report.service';
import { DailyReportController } from './daily-report.controller';
import { GlobalMetricsService } from './global-metrics.service';
import { GlobalMetricsController } from './global-metrics.controller';
import { PlatformCredentialsService } from './platform-credentials.service';
import { AuthExchangeService } from './auth-exchange.service';
import { AuthExchangeController } from './auth-exchange.controller';
import { FacebookCollector } from './facebook-collector';
import { TikTokCollector } from './tiktok-collector';
import { InstagramCollector } from './instagram-collector';
import { CollectorService } from './collector.service';
import { CollectorController } from './collector.controller';
import { PageInsightsReportsService } from './page-insights-reports.service';
import { PageInsightsReportsController } from './page-insights-reports.controller';
import { PageInsightsCronService } from './page-insights-cron.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UrlSchema } from '../notifications/urls.schema';

@Module({
    imports: [
        MongooseModule.forFeature([
            { name: 'MediaOutlet', schema: mediaOutletSchema },
            { name: 'Page', schema: pageSchema },
            { name: 'DailySnapshot', schema: dailySnapshotSchema },
            { name: 'PostMetric', schema: postMetricSchema },
            { name: 'DailyReport', schema: dailyReportSchema },
            { name: 'PlatformCredential', schema: platformCredentialSchema },
            { name: 'PageInsightsReport', schema: pageInsightsReportSchema },
            { name: 'Url', schema: UrlSchema },
        ]),
        HttpModule,
    ],
    controllers: [
        MediaOutletsController,
        PagesController,
        DailyReportController,
        GlobalMetricsController,
        AuthExchangeController,
        CollectorController,
        PageInsightsReportsController,
    ],
    providers: [
        MediaOutletsService,
        PagesService,
        DailyReportService,
        GlobalMetricsService,
        PlatformCredentialsService,
        AuthExchangeService,
        FacebookCollector,
        TikTokCollector,
        InstagramCollector,
        CollectorService,
        PageInsightsReportsService,
        PageInsightsCronService,
        NotificationsService,
    ],
})
export class PageInsightsModule { }
