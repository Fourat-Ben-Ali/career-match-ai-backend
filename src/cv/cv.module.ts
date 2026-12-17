import { OcrService } from './ocr.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { CvDocumentEntity } from '../database/entities/cv-document.entity';
import { CvController } from './cv.controller';
import { CvService } from './cv.service';

import { AiModule } from '../ai/ai.module';
@Module({
  imports: [
    AiModule,
    NotificationsModule,
    AuthModule,
    TypeOrmModule.forFeature([CvDocumentEntity]),
  ],
  controllers: [CvController],
  providers: [CvService, OcrService],
})
export class CvModule {}
