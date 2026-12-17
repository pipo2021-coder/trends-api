import { Module } from '@nestjs/common';
import { FeelingsController } from './feelings.controller';
import { FeelingsService } from './feelings.service';
import { MongooseModule } from '@nestjs/mongoose';
import { feelingSchema } from './feelings.schema';
import { trendsSchema } from 'src/trends/trends.schema';
import { TrendsService } from 'src/trends/trends.service';
import { CommentsService } from 'src/comments/comments.service';
import { commentsSchema } from 'src/comments/comments.schema';
import { datasetSchema } from 'src/datasets/dataset.schema';
import { HttpModule } from '@nestjs/axios';
@Module({
  controllers: [FeelingsController],
  providers: [FeelingsService, TrendsService, CommentsService],
  imports: [MongooseModule.forFeature([
    { name: 'Feelings', schema: feelingSchema },
    { name: 'Trends', schema: trendsSchema },
    { name: 'Comments', schema: commentsSchema },
    { name: 'Dataset', schema: datasetSchema },
  ]), HttpModule]
})
export class FeelingsModule { }
