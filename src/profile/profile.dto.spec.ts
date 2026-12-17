import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CandidateProfileDto } from './profile.dto';
describe('Profile validation', () => {
  const profile = {
    fullName: 'Sample User',
    email: 'sample@example.com',
    phone: '',
    headline: '',
    summary: '',
    location: '',
    skills: [],
    experience: [],
    education: [],
    languages: [],
    projects: [],
    certifications: [],
  };
  it.each([
    ['2026-12', 0],
    ['2026-13', 1],
    ['2026-00', 1],
    ['', 0],
  ])('checks issue month %s', (issueDate, expected) => {
    const dto = plainToInstance(CandidateProfileDto, {
      ...profile,
      certifications: [{ name: 'Degree', issuer: 'College', issueDate }],
    });
    expect(validateSync(dto)).toHaveLength(expected as number);
  });
});
