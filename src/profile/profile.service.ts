import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CandidateProfileEntity } from '../database/entities/candidate-profile.entity';
import type { CandidateProfileDto } from './profile.dto';

const emptyProfile = {
  certifications: [],
  education: [],
  email: '',
  experience: [],
  fullName: '',
  headline: '',
  languages: [],
  location: '',
  phone: '',
  projects: [],
  skills: [],
  summary: '',
};

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(CandidateProfileEntity)
    private readonly profiles: Repository<CandidateProfileEntity>,
  ) {}

  async get(userId: string): Promise<Record<string, unknown>> {
    const profile = await this.profiles.findOneBy({ userId });
    return profile?.data ?? emptyProfile;
  }

  async save(userId: string, dto: CandidateProfileDto) {
    const profile = await this.profiles.findOneBy({ userId });
    if (profile) {
      profile.data = { ...dto };
      await this.profiles.save(profile);
      return profile.data;
    }

    const created = this.profiles.create({ data: { ...dto }, userId });
    await this.profiles.save(created);
    return created.data;
  }
}
