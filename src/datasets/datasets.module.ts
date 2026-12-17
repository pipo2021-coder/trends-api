import { Module } from '@nestjs/common';
import { DatasetsController } from './datasets.controller';
import { DatasetsService } from './datasets.service';
import { MongooseModule } from '@nestjs/mongoose';
import { datasetSchema } from './dataset.schema';
import { scraperSchema } from 'src/scrapers/scrapper.schema';
import { ScrapersService } from 'src/scrapers/scrapers.service';
import { EmbeddingsService } from 'src/embeddings/embeddings/embeddings.service';
import { TrendsService } from 'src/trends/trends.service';
import { FeelingsService } from 'src/comments/feelings/feelings/feelings.service';
import { CommentsService } from 'src/comments/comments.service';
import { trendsSchema } from 'src/trends/trends.schema';
import { feelingSchema } from 'src/comments/feelings/feelings/feelings.schema';
import { commentsSchema } from 'src/comments/comments.schema';
import { embeddingSchema } from 'src/embeddings/embeddings/embeddings.schema';
import { HttpModule, HttpService } from '@nestjs/axios';
import { ConfigModule, ConfigService } from '@nestjs/config';
@Module({
  controllers: [DatasetsController],
  providers: [DatasetsService, ScrapersService, EmbeddingsService, TrendsService, FeelingsService, CommentsService],
  imports: [MongooseModule.forFeature([
    { name: 'Scraper', schema: scraperSchema },
    { name: 'Dataset', schema: datasetSchema },
    { name: 'Trends', schema: trendsSchema },
    { name: 'Embedding', schema: embeddingSchema },
    { name: 'Feelings', schema: feelingSchema },
    { name: 'Comments', schema: commentsSchema },
  ]),
    HttpModule,
    ConfigModule

  ]
})
export class DatasetsModule { }
