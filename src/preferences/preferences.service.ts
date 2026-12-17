import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JobPreferencesEntity } from '../database/entities/job-preferences.entity';
import type { JobPreferencesDto } from './preferences.dto';

const defaultPreferences = {
  contractTypes: [],
  discovery: {
    enabled: true,
    frequency: 'weekly',
    includeAdjacentTitles: true,
  },
  experienceLevel: 'any',
  jobTitles: [],
  locations: [],
  relocation: false,
  salaryRange: { currency: 'USD', maxAnnual: null, minAnnual: null },
  workModes: [],
};

@Injectable()
export class PreferencesService {
  constructor(
    @InjectRepository(JobPreferencesEntity)
    private readonly preferences: Repository<JobPreferencesEntity>,
  ) {}

  async get(userId: string): Promise<Record<string, unknown>> {
    const saved = await this.preferences.findOneBy({ userId });
    return saved?.data ?? defaultPreferences;
  }

  async save(userId: string, dto: JobPreferencesDto) {
    const min = dto.salaryRange.minAnnual;
    const max = dto.salaryRange.maxAnnual;
    if (
      !currencies.has(dto.salaryRange.currency) ||
      !frequencies.has(dto.discovery.frequency) ||
      (min !== null && (!Number.isFinite(min) || min < 0)) ||
      (max !== null && (!Number.isFinite(max) || max < 0)) ||
      (min !== null && max !== null && min > max)
    ) {
      throw new BadRequestException(
        'The salary range or discovery settings are invalid.',
      );
    }

    const data = {
      ...dto,
      jobTitles: [
        ...new Set(dto.jobTitles.map((value) => value.trim()).filter(Boolean)),
      ],
      locations: [
        ...new Set(dto.locations.map((value) => value.trim()).filter(Boolean)),
      ],
    };
    const saved = await this.preferences.findOneBy({ userId });
    if (saved) {
      saved.data = data;
      await this.preferences.save(saved);
      return saved.data;
    }

    const created = this.preferences.create({ data, userId });
    await this.preferences.save(created);
    return created.data;
  }
}

const currencies = new Set(['USD', 'CAD', 'GBP', 'EUR', 'AUD']);
const frequencies = new Set(['daily', 'weekly', 'never']);
