import { Module } from '@nestjs/common';
import { EmbeddingsController } from './embeddings.controller';
import { EmbeddingsService } from './embeddings.service';
import { MongooseModule } from '@nestjs/mongoose';
import { embeddingSchema } from './embeddings.schema';
import { ConfigModule } from '@nestjs/config';
@Module({
  controllers: [EmbeddingsController],
  providers: [EmbeddingsService],
  imports: [MongooseModule.forFeature([
    { name: 'Embedding', schema: embeddingSchema },
  ]), ConfigModule]
})
export class EmbeddingsModule { }
