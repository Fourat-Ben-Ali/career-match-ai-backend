import { OcrService } from './ocr.service';
import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CvAiRequest, CvCorrectionsDto } from './cv.dto';
import { CvService } from './cv.service';

@Controller('cvs')
@UseGuards(JwtAuthGuard)
export class CvController {
  constructor(
    private readonly service: CvService,
    private ocr: OcrService,
  ) {}
  @Post(':id/ocr') ocrstart(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ocr.start(user.id, id);
  }
  @Get(':id/ocr') ocrstatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ocr.status(user.id, id);
  }
  @Post(':id/ocr/cancel') ocrcancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ocr.cancel(user.id, id);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.service.list(user.id);
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
      storage: memoryStorage(),
    }),
  )
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile()
    file: {
      size: number;
      mimetype: string;
      buffer: Buffer;
      originalname: string;
    },
  ) {
    if (!file) {
      throw new BadRequestException('A PDF file is required.');
    }
    return this.service.upload(user.id, file);
  }

  @Get(':id/file')
  async getFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() response: Response,
  ) {
    const file = await this.service.getFile(user.id, id);
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Type', file.contentType);
    response.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    );
    response.setHeader('Content-Length', file.fileSize);
    response.send(file.content);
  }

  @Post(':id/extract')
  extract(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.extract(user.id, id, true);
  }
  @Get(':id/extraction')
  extraction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.extract(user.id, id, false);
  }
  @Post(':id/suggestions')
  suggest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CvAiRequest,
  ) {
    return this.service.suggest(user.id, id, dto);
  }
  @Patch(':id')
  saveCorrections(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CvCorrectionsDto,
  ) {
    return this.service.saveCorrections(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(user.id, id);
  }
}
