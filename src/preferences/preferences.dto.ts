import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const contractTypes = [
  'full-time',
  'part-time',
  'contract',
  'temporary',
  'internship',
];
const workModes = ['remote', 'hybrid', 'on-site'];
const experienceLevels = ['any', 'entry', 'mid', 'senior', 'lead', 'executive'];
const currencies = ['USD', 'CAD', 'GBP', 'EUR', 'AUD'];
const frequencies = ['daily', 'weekly', 'never'];

export class SalaryRangeDto {
  @IsIn(currencies)
  currency!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minAnnual!: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxAnnual!: number | null;
}

export class DiscoverySettingsDto {
  @IsBoolean()
  enabled!: boolean;

  @IsIn(frequencies)
  frequency!: string;

  @IsBoolean()
  includeAdjacentTitles!: boolean;
}

export class JobPreferencesDto {
  @IsOptional() @IsIn(['all', 'tn', 'tn-remote', 'regional']) market?: string;
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  jobTitles!: string[];

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(160, { each: true })
  locations!: string[];

  @IsArray()
  @ArrayMaxSize(5)
  @IsIn(contractTypes, { each: true })
  contractTypes!: string[];

  @IsIn(experienceLevels)
  experienceLevel!: string;

  @IsArray()
  @ArrayMaxSize(3)
  @IsIn(workModes, { each: true })
  workModes!: string[];

  @IsBoolean()
  relocation!: boolean;

  @IsDefined()
  @ValidateNested()
  @Type(() => SalaryRangeDto)
  salaryRange!: SalaryRangeDto;

  @IsDefined()
  @ValidateNested()
  @Type(() => DiscoverySettingsDto)
  discovery!: DiscoverySettingsDto;
}
