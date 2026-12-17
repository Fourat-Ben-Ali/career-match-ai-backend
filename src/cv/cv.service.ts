import { NotificationsService } from '../notifications/notifications.service';
import {
  BadRequestException,
  ServiceUnavailableException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CvDocumentEntity } from '../database/entities/cv-document.entity';
import type { CvCorrectionsDto } from './cv.dto';

const maxFileSize = 10 * 1024 * 1024;

import { AiService } from '../ai/ai.service';
import { aiTask, suggestions } from './cv-facts';
import { extractPdf } from './extract-pdf';
import type { CvAiRequest } from './cv.dto';
@Injectable()
export class CvService {
  constructor(
    private readonly ai: AiService,
    private readonly alerts: NotificationsService,
    @InjectRepository(CvDocumentEntity)
    private readonly documents: Repository<CvDocumentEntity>,
  ) {}

  async list(userId: string) {
    const records = await this.documents.find({
      select: {
        id: true,
        fileName: true,
        fileSize: true,
        createdAt: true,
        corrections: true,
      },
      order: { createdAt: 'DESC' },
      where: { userId },
    });
    return records.map((record) => this.toPublicDto(record));
  }

  async upload(
    userId: string,
    file: {
      size: number;
      mimetype: string;
      buffer: Buffer;
      originalname: string;
    },
  ) {
    if (
      !file ||
      file.size > maxFileSize ||
      file.mimetype !== 'application/pdf' ||
      file.buffer.subarray(0, 5).toString() !== '%PDF-'
    ) {
      throw new BadRequestException(
        'CV must be a valid PDF no larger than 10 MB.',
      );
    }

    const record = this.documents.create({
      content: file.buffer,
      contentType: 'application/pdf',
      corrections: null,
      fileName: file.originalname.replace(/[^\w .()-]/g, '_').slice(0, 255),
      fileSize: file.size,
      userId,
    });
    const saved = await this.documents.save(record);
    await this.alerts.createIfEnabled(
      userId,
      'cv',
      'CV uploaded',
      saved.fileName,
    );
    return this.toPublicDto(saved);
  }

  async getFile(userId: string, id: string): Promise<CvDocumentEntity> {
    const record = await this.documents.findOneBy({ id, userId });
    if (!record) {
      throw new NotFoundException('CV document not found.');
    }
    return record;
  }

  private async cached(userId: string, id: string) {
    const doc = await this.documents.findOne({
      where: { userId, id },
      select: { id: true, extraction: true },
    });
    if (!doc) throw new NotFoundException('CV document not found.');
    return doc.extraction;
  }
  private activeExtractions = 0;
  async extract(userId: string, id: string, retry: boolean) {
    let result = await this.cached(userId, id);
    if (retry) {
      if (this.activeExtractions >= 2)
        throw new ServiceUnavailableException(
          'PDF readers are busy. Retry shortly.',
        );
      this.activeExtractions++;
      try {
        const file = await this.getFile(userId, id);
        result = await extractPdf(file.content);
      } finally {
        this.activeExtractions--;
      }
      const update = await this.documents.update(
        { userId, id },
        { extraction: result },
      );
      if (!update.affected) throw new NotFoundException();
    }
    if (!result) return { status: 'pending', text: '', facts: [] };
    return { ...result, facts: suggestions(result.text) };
  }
  async suggest(userId: string, id: string, dto: CvAiRequest) {
    const result = await this.cached(userId, id);
    if (!result?.text || !dto.text.trim() || !result.text.includes(dto.text))
      throw new BadRequestException('Select an excerpt from this CV.');
    const task = aiTask(dto.text);
    if (!task.input.text) return [];
    return this.ai.generate(userId, dto.consent, task);
  }
  async saveCorrections(userId: string, id: string, dto: CvCorrectionsDto) {
    const record = await this.getFile(userId, id);
    record.corrections = { ...dto };
    return this.toPublicDto(await this.documents.save(record));
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.documents.delete({ id, userId });
    if (!result.affected) {
      throw new NotFoundException('CV document not found.');
    }
  }

  private toPublicDto(record: CvDocumentEntity) {
    return {
      corrections: record.corrections,
      createdAt: record.createdAt,
      fileName: record.fileName,
      fileSize: record.fileSize,
      id: record.id,
    };
  }
}
