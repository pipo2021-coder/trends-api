import { Module } from '@nestjs/common';
import { ScrapersController } from './scrapers.controller';
import { ScrapersService } from './scrapers.service';
import { MongooseModule } from '@nestjs/mongoose';
import { scraperSchema } from './scrapper.schema';
import { datasetSchema } from 'src/datasets/dataset.schema';
import { trendsSchema } from 'src/trends/trends.schema';
@Module({
  controllers: [ScrapersController],
  providers: [ScrapersService],
  imports: [MongooseModule.forFeature([
    { name: 'Scraper', schema: scraperSchema },
    { name: 'Dataset', schema: datasetSchema },
    { name: 'Trends', schema: trendsSchema },
  ])]
})
export class ScrapersModule { }
