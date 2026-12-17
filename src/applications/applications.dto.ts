import { IsIn, IsString, Matches, MaxLength } from 'class-validator';

const statuses = [
  'planned',
  'applied',
  'interviewing',
  'offer',
  'rejected',
  'withdrawn',
];

export class CreateApplicationDto {
  @IsString()
  @MaxLength(160)
  jobTitle!: string;

  @IsString()
  @MaxLength(160)
  company!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  applicationDate!: string;

  @IsString()
  @MaxLength(120)
  cvVersion!: string;

  @IsString()
  @MaxLength(4000)
  notes!: string;

  @IsIn(statuses)
  status!: string;
}

export class UpdateApplicationDto {
  @IsString()
  @MaxLength(4000)
  notes!: string;

  @IsIn(statuses)
  nextStatus!: string;
}
