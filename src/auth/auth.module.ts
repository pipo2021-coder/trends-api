import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AppController } from '../app/app.controller';
import { AtStrategy } from './strategies/at.strategy';
import { AppService } from 'src/app/app.service';
import { RtStrategy } from './strategies/rt.strategy';
import { MongooseModule } from '@nestjs/mongoose';
import { UserSchema } from 'src/users/users.schema';
import { NotificationsService } from 'src/notifications/notifications.service';
import { UrlSchema } from 'src/notifications/urls.schema';
import { ScrapersService } from 'src/scrapers/scrapers.service';
import { scraperSchema } from 'src/scrapers/scrapper.schema';
import { datasetSchema } from 'src/datasets/dataset.schema';
import { trendsSchema } from 'src/trends/trends.schema';
import { CronService } from 'src/cron/cron.service';
import { DatasetsService } from 'src/datasets/datasets.service';
import { EmbeddingsService } from 'src/embeddings/embeddings/embeddings.service';
import { TrendsService } from 'src/trends/trends.service';
import { FeelingsService } from 'src/comments/feelings/feelings/feelings.service';
import { CommentsService } from 'src/comments/comments.service';
import { HttpModule, HttpService } from '@nestjs/axios';
import { ReportsService } from 'src/reports/reports.service';
import { embeddingSchema } from 'src/embeddings/embeddings/embeddings.schema';
import { feelingSchema } from 'src/comments/feelings/feelings/feelings.schema';
import { commentsSchema } from 'src/comments/comments.schema';
import { reportSchema } from 'src/reports/reports.schema';
@Module({
    imports: [
        PassportModule,
        JwtModule.register({}),
        MongooseModule.forFeature([{ name: 'User', schema: UserSchema },
        { name: 'Url', schema: UrlSchema },
        { name: 'Scraper', schema: scraperSchema },
        { name: 'Dataset', schema: datasetSchema },
        { name: 'Trends', schema: trendsSchema },
        { name: 'Embedding', schema: embeddingSchema },
        { name: 'Feelings', schema: feelingSchema },
        { name: 'Comments', schema: commentsSchema },
        { name: 'Report', schema: reportSchema },
        ]),
        HttpModule
    ],
    controllers: [AppController],
    providers: [AuthService, AtStrategy, AppService, RtStrategy, NotificationsService, ScrapersService, CronService, DatasetsService, EmbeddingsService, TrendsService, FeelingsService, CommentsService, ReportsService],
})
export class AuthModule { }