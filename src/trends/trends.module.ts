import { Module } from '@nestjs/common';
import { TrendsController } from './trends.controller';
import { TrendsService } from './trends.service';
import { trendsSchema } from './trends.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { DatasetsService } from 'src/datasets/datasets.service';
import { datasetSchema } from 'src/datasets/dataset.schema';
import { HttpModule } from '@nestjs/axios';

@Module({
  controllers: [TrendsController],
  providers: [TrendsService, DatasetsService],
  imports: [MongooseModule.forFeature([
    { name: 'Trends', schema: trendsSchema },
    { name: 'Dataset', schema: datasetSchema },
  ]),
    HttpModule
  ]
})
export class TrendsModule { }
