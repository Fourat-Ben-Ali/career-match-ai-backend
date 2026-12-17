import {
  IsBoolean,
  MinLength,
  IsArray,
  IsString,
  MaxLength,
} from 'class-validator';

export class CvCorrectionsDto {
  @IsString()
  @MaxLength(160)
  fullName!: string;

  @IsString()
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

  @IsArray()
  @IsString({ each: true })
  skills!: string[];
}

export class CvAiRequest {
  @IsBoolean() consent!: boolean;
  @IsString() @MinLength(1) @MaxLength(1800) text!: string;
}
