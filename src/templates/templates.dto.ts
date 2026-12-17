import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateTemplateDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsString()
  @MinLength(1)
  source!: string;
}

export class SetDefaultTemplateDto {
  @IsString()
  @MaxLength(100)
  templateId!: string;
}
