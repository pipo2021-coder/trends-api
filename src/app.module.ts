import { Module } from '@nestjs/common';
import { TiktokModule } from './scrapers/tiktok/tiktok.module';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScrapersModule } from './scrapers/scrapers.module';
import { DatasetsModule } from './datasets/datasets.module';
import { CommentsModule } from './comments/comments.module';
import { EmbeddingsModule } from './embeddings/embeddings/embeddings.module';
import { TrendsModule } from './trends/trends.module';
import { PageInsightsModule } from './page-insights/page-insights.module';
import { AppController } from './app/app.controller';
import { AppService } from './app/app.service';
import { CronService } from './cron/cron.service';
import { CronController } from './cron/cron.controller';
import { ScheduleModule } from '@nestjs/schedule';
import { DatasetsService } from './datasets/datasets.service';
import { scraperSchema } from './scrapers/scrapper.schema';
import { datasetSchema } from './datasets/dataset.schema';
import { ScrapersService } from './scrapers/scrapers.service';
import { trendsSchema } from './trends/trends.schema';
import { EmbeddingsService } from './embeddings/embeddings/embeddings.service';
import { embeddingSchema } from './embeddings/embeddings/embeddings.schema';
import { TrendsService } from './trends/trends.service';
import { FeelingsService } from './comments/feelings/feelings/feelings.service';
import { CommentsService } from './comments/comments.service';
import { feelingSchema } from './comments/feelings/feelings/feelings.schema';
import { commentsSchema } from './comments/comments.schema';
import { HttpModule, HttpService } from '@nestjs/axios';
import { ReportsController } from './reports/reports.controller';
import { ReportsModule } from './reports/reports.module';
import { ReportsService } from './reports/reports.service';
import { reportSchema } from './reports/reports.schema';
import { AuthService } from './auth/auth.service';
import { JwtService } from '@nestjs/jwt';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD } from '@nestjs/core';
import { AtGuard } from './common/guards/at.guard';
import { UsersModule } from './users/users.module';
import { UserSchema } from './users/users.schema';
import { MailerModule } from '@nestjs-modules/mailer';
import { NotificationsService } from './notifications/notifications.service';
import { UrlSchema } from './notifications/urls.schema';
@Module({
  imports: [TiktokModule,
    ConfigModule.forRoot({
      isGlobal: true,
      // Sin NODE_ENV (dev local, npm run start:dev) usa .env.development. En producción,
      // PM2/docker-compose ya inyectan NODE_ENV=production y las variables reales via
      // environment/env_file — si ese .env.production no existe físicamente en el contenedor
      // (no se commitea, ver .gitignore), @nestjs/config simplemente no encuentra nada que
      // fusionar y sigue con las variables que el entorno ya trae puestas.
      envFilePath: `.env.${process.env.NODE_ENV || 'development'}`,
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        uri: configService.get<string>('MONGO_URL'),
      }),
    }),
    ScrapersModule,
    DatasetsModule,
    CommentsModule,
    EmbeddingsModule,
    TrendsModule,
    PageInsightsModule,
    ScheduleModule.forRoot(),
    MongooseModule.forFeature([
      { name: 'Scraper', schema: scraperSchema },
      { name: 'Dataset', schema: datasetSchema },
      { name: 'Trends', schema: trendsSchema },
      { name: 'Embedding', schema: embeddingSchema },
      { name: 'Feelings', schema: feelingSchema },
      { name: 'Comments', schema: commentsSchema },
      { name: 'Report', schema: reportSchema },
      { name: 'User', schema: UserSchema },
      { name: 'Url', schema: UrlSchema }
    ]),
    HttpModule,
    ReportsModule,
    AuthModule,
    UsersModule,
    MailerModule.forRootAsync({
      useFactory: async (config: ConfigService) => ({
        transport: {
          host: config.get('MAIL_HOST'),
          port: config.get<number>('MAIL_PORT'),
          secure: true,
          auth: {
            user: config.get('MAIL_USER'),
            pass: config.get('MAIL_PASS'),
          },
        },
        defaults: {
          from: config.get('MAIL_FROM'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AppController, ReportsController, CronController],
  providers: [
    AppService,
    CronService,
    ConfigService,
    DatasetsService,
    ScrapersService,
    EmbeddingsService,
    TrendsService,
    FeelingsService,
    CommentsService,
    ReportsService,
    AuthService,
    JwtService,
    { provide: APP_GUARD, useClass: AtGuard },
    NotificationsService
  ],
})
export class AppModule { }
