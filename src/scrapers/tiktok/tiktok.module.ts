import { Module } from '@nestjs/common';
import { TiktokController } from './tiktok.controller';
import { MongooseModule } from '@nestjs/mongoose/dist/mongoose.module';
import { scraperSchema } from '../scrapper.schema';
import { ScrapersService } from '../scrapers.service';
import { Gateway } from 'src/gateway';
import { datasetSchema } from 'src/datasets/dataset.schema';
import { trendsSchema } from 'src/trends/trends.schema';
import { HttpModule } from '@nestjs/axios';

@Module({
  providers: [ScrapersService, Gateway],
  controllers: [TiktokController],
  imports: [HttpModule, MongooseModule.forFeature([
    { name: 'Scraper', schema: scraperSchema },
    { name: 'Dataset', schema: datasetSchema },
    { name: 'Trends', schema: trendsSchema },
  ])]
})
export class TiktokModule { }
