import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as bodyParser from 'body-parser';
import { NestExpressApplication } from '@nestjs/platform-express';
import { NotificationsService } from './notifications/notifications.service';
import { AllExceptionsFilter } from './http-exeption/http-exeption.filter';
async function bootstrap() {

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {

    bodyParser: true,
  });
  const notificationService = app.get(NotificationsService);
  app.useGlobalFilters(new AllExceptionsFilter(notificationService));

  app.useBodyParser('json', { limit: '50mb' });
  app.useBodyParser('urlencoded', { limit: '50mb', extended: true });


  app.enableCors({
    origin: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    credentials: true,
  });

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
