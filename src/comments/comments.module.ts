import { Module } from '@nestjs/common';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { MongooseModule } from '@nestjs/mongoose';
import { commentsSchema } from './comments.schema';
import { datasetSchema } from '../datasets/dataset.schema';
import { FeelingsModule } from './feelings/feelings/feelings.module';
@Module({
  controllers: [CommentsController],
  providers: [CommentsService],
  imports: [MongooseModule.forFeature([
    { name: 'Comments', schema: commentsSchema },
    { name: 'Dataset', schema: datasetSchema },
  ]), FeelingsModule]
})
export class CommentsModule { }
