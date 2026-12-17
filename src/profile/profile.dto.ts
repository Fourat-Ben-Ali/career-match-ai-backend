import {
  IsArray,
  IsEmail,
  ValidateNested,
  Matches,
  ArrayMaxSize,
  IsString,
  MaxLength,
} from 'class-validator';

import { Type } from 'class-transformer';
class ExperienceEntry {
  @IsString() @Matches(/\S/) @MaxLength(200) company!: string;
  @IsString() @Matches(/\S/) @MaxLength(200) role!: string;
  @IsString() @MaxLength(1500) description!: string;
  @IsString()
  @Matches(/^(?:\d{4}-(?:0[1-9]|1[0-2]))?$/)
  @MaxLength(200)
  endDate!: string;
  @IsString() @MaxLength(200) location!: string;
  @IsString()
  @Matches(/^(?:\d{4}-(?:0[1-9]|1[0-2]))?$/)
  @MaxLength(200)
  startDate!: string;
}
class EducationEntry {
  @IsString() @Matches(/\S/) @MaxLength(200) institution!: string;
  @IsString() @Matches(/\S/) @MaxLength(200) qualification!: string;
  @IsString() @MaxLength(200) fieldOfStudy!: string;
  @IsString()
  @Matches(/^(?:\d{4}-(?:0[1-9]|1[0-2]))?$/)
  @MaxLength(200)
  startDate!: string;
  @IsString()
  @Matches(/^(?:\d{4}-(?:0[1-9]|1[0-2]))?$/)
  @MaxLength(200)
  endDate!: string;
}
class SkillsEntry {
  @IsString() @Matches(/\S/) @MaxLength(200) name!: string;
  @IsString() @MaxLength(200) level!: string;
}
class LanguagesEntry {
  @IsString() @Matches(/\S/) @MaxLength(200) name!: string;
  @IsString() @MaxLength(200) proficiency!: string;
}
class CertificationsEntry {
  @IsString() @Matches(/\S/) @MaxLength(200) name!: string;
  @IsString() @MaxLength(200) issuer!: string;
  @IsString()
  @Matches(/^(?:\d{4}-(?:0[1-9]|1[0-2]))?$/)
  @MaxLength(200)
  issueDate!: string;
}
class ProjectsEntry {
  @IsString() @Matches(/\S/) @MaxLength(200) name!: string;
  @IsString() @MaxLength(1500) description!: string;
  @IsString() @MaxLength(200) role!: string;
  @IsString() @MaxLength(2048) url!: string;
}
export class CandidateProfileDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(160)
  fullName!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MaxLength(60)
  phone!: string;

  @IsString()
  @MaxLength(180)
  headline!: string;

  @IsString()
  @MaxLength(160)
  location!: string;

  @IsString()
  @MaxLength(2000)
  summary!: string;

  @IsArray()
  @ArrayMaxSize(100)
  @Type(() => ExperienceEntry)
  @ValidateNested({ each: true })
  experience!: ExperienceEntry[];

  @IsArray()
  @ArrayMaxSize(100)
  @Type(() => EducationEntry)
  @ValidateNested({ each: true })
  education!: EducationEntry[];

  @IsArray()
  @ArrayMaxSize(100)
  @Type(() => SkillsEntry)
  @ValidateNested({ each: true })
  skills!: SkillsEntry[];

  @IsArray()
  @ArrayMaxSize(100)
  @Type(() => LanguagesEntry)
  @ValidateNested({ each: true })
  languages!: LanguagesEntry[];

  @IsArray()
  @ArrayMaxSize(100)
  @Type(() => CertificationsEntry)
  @ValidateNested({ each: true })
  certifications!: CertificationsEntry[];

  @IsArray()
  @ArrayMaxSize(100)
  @Type(() => ProjectsEntry)
  @ValidateNested({ each: true })
  projects!: ProjectsEntry[];
}
