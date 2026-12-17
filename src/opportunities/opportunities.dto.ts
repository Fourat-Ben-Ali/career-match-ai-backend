import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ListOpportunitiesQuery {
  @IsOptional() @IsIn(['all', 'tn', 'tn-remote', 'regional']) market?: string;
  @IsOptional()
  @IsString()
  @MaxLength(200)
  query?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  workMode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  contractType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  experienceLevel?: string;

  @IsOptional()
  @IsIn(['match', 'newest', 'company'])
  sortBy = 'match';

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  page = 1;
  @IsOptional() @IsIn(['true', 'false']) bookmarked?: string;
  @IsOptional() @IsIn(['true', 'false']) live?: string;
  @IsOptional() @IsIn(['true', 'false']) preferred?: string;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  limit = 6;
}
