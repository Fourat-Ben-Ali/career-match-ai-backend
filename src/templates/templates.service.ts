import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { LatexTemplateEntity } from '../database/entities/latex-template.entity';
import { UserSettingsEntity } from '../database/entities/user-settings.entity';
import type { CreateTemplateDto } from './templates.dto';

const builtInTemplateIds = [
  'builtin-modern-minimal',
  'builtin-classic',
  'builtin-technical',
];
const maxTemplates = 10;
const maxSourceBytes = 256 * 1024;

@Injectable()
export class TemplatesService {
  constructor(
    @InjectRepository(LatexTemplateEntity)
    private readonly templates: Repository<LatexTemplateEntity>,
    @InjectRepository(UserSettingsEntity)
    private readonly settings: Repository<UserSettingsEntity>,
  ) {}

  async list(userId: string) {
    const [templates, settings] = await Promise.all([
      this.templates.find({ order: { uploadedAt: 'ASC' }, where: { userId } }),
      this.settings.findOneBy({ userId }),
    ]);
    return {
      defaultTemplateId: settings?.defaultTemplateId ?? builtInTemplateIds[0],
      templates: templates.map((template) => ({
        description: 'Personal source uploaded and stored in your account.',
        id: template.id,
        name: template.name,
        origin: 'uploaded' as const,
        source: template.source,
        uploadedAt: template.uploadedAt,
      })),
    };
  }

  async create(userId: string, dto: CreateTemplateDto) {
    this.validateSource(dto.source);
    const count = await this.templates.countBy({ userId });
    if (count >= maxTemplates) {
      throw new ConflictException(
        `You can keep up to ${maxTemplates} personal templates.`,
      );
    }
    const template = await this.templates.save(
      this.templates.create({
        name: dto.name.trim(),
        source: dto.source,
        userId,
      }),
    );
    return {
      description: 'Personal source uploaded and stored in your account.',
      id: template.id,
      name: template.name,
      origin: 'uploaded' as const,
      source: template.source,
      uploadedAt: template.uploadedAt,
    };
  }

  async update(userId: string, id: string, dto: CreateTemplateDto) {
    this.validateSource(dto.source);
    const result = await this.templates.update(
      { userId, id },
      { name: dto.name.trim(), source: dto.source },
    );
    if (!result.affected) throw new NotFoundException();
    return this.list(userId);
  }
  async remove(userId: string, id: string): Promise<{ success: true }> {
    const template = await this.templates.findOneBy({ id, userId });
    if (!template) {
      throw new NotFoundException('Personal template not found.');
    }
    await this.templates.remove(template);
    const settings = await this.getOrCreateSettings(userId);
    if (settings.defaultTemplateId === id) {
      settings.defaultTemplateId = builtInTemplateIds[0];
      await this.settings.save(settings);
    }
    return { success: true };
  }

  async setDefault(userId: string, templateId: string) {
    if (
      !builtInTemplateIds.includes(templateId) &&
      (!isUUID(templateId) ||
        !(await this.templates.exists({ where: { id: templateId, userId } })))
    ) {
      throw new NotFoundException('Template not found in your library.');
    }
    const settings = await this.getOrCreateSettings(userId);
    settings.defaultTemplateId = templateId;
    await this.settings.save(settings);
    return { defaultTemplateId: templateId };
  }

  private validateSource(source: string): void {
    if (Buffer.byteLength(source, 'utf8') > maxSourceBytes) {
      throw new BadRequestException(
        'Template source must be 256 KB or smaller.',
      );
    }
    if (
      !source.trim() ||
      !/\\documentclass(?:\[[^\]]*\])?\s*\{[^}]+\}/i.test(source) ||
      !/\\begin\s*\{\s*document\s*\}/i.test(source) ||
      !/\\end\s*\{\s*document\s*\}/i.test(source)
    ) {
      throw new BadRequestException(
        'Template must include documentclass, begin document, and end document markers.',
      );
    }
  }

  private async getOrCreateSettings(
    userId: string,
  ): Promise<UserSettingsEntity> {
    const existing = await this.settings.findOneBy({ userId });
    if (existing) {
      return existing;
    }
    return this.settings.create({ userId });
  }
}
