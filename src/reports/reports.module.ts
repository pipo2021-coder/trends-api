import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ScrapersService } from 'src/scrapers/scrapers.service';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { embeddingSchema } from 'src/embeddings/embeddings/embeddings.schema';
import { datasetSchema } from 'src/datasets/dataset.schema';
import { trendsSchema } from 'src/trends/trends.schema';
import { scraperSchema } from 'src/scrapers/scrapper.schema';
import { DatasetsService } from 'src/datasets/datasets.service';
import { TrendsService } from 'src/trends/trends.service';
import { EmbeddingsService } from 'src/embeddings/embeddings/embeddings.service';
import { ReportsService } from './reports.service';
import { reportSchema } from './reports.schema';
import { HttpModule } from '@nestjs/axios';
import { NotificationsService } from 'src/notifications/notifications.service';
import { UrlSchema } from 'src/notifications/urls.schema';
@Module({
  controllers: [ReportsController],
  providers: [ScrapersService, ConfigModule, DatasetsService, TrendsService, EmbeddingsService, ReportsService, NotificationsService],
  imports: [
    MongooseModule.forFeature([
      { name: 'Dataset', schema: datasetSchema },
      { name: 'Trends', schema: trendsSchema },
      { name: 'Scraper', schema: scraperSchema },
      { name: 'Report', schema: reportSchema },
      { name: 'Url', schema: UrlSchema },
      { name: 'Embedding', schema: embeddingSchema },
    ]),
    HttpModule,
  ]
})
export class ReportsModule { }
