import { groundedText } from './privacy';
import {
  exactRecord,
  matchKeywords,
  requireCvFacts,
  threeSentences,
} from './validation';
import { CvReviewRequest, reviewTask } from './review';
import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  Matches,
} from 'class-validator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';
export class SummaryRequest {
  @IsOptional() @IsIn(['en', 'fr']) language?: 'en' | 'fr';
  @IsBoolean() consent!: boolean;
  @IsString() @Matches(/\S/) @MaxLength(160) role!: string;
  @IsString() @MaxLength(2000) skills!: string;
  @IsString() @MaxLength(2000) summary!: string;
}
@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private ai: AiService) {}
  @Get('status') status() {
    return this.ai.status();
  }
  @Post('cv-review') review(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CvReviewRequest,
  ) {
    return this.ai.generate(user.id, dto.consent, reviewTask(dto));
  }
  @Post('resume-summary') summary(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SummaryRequest,
  ) {
    return this.ai.generate(user.id, dto.consent, {
      input: { skills: dto.skills, summary: dto.summary },
      checkFacts: requireCvFacts,
      instructions:
        dto.language === 'fr'
          ? 'Rédige un résumé de CV en français, en exactement trois phrases. Retourne summary et keywords, avec un à trois mots-clés recopiés du champ skills. Utilise uniquement les termes professionnels fournis. N’ajoute aucun nom, lieu, date, chiffre ni qualification.'
          : 'Write an English CV summary in exactly three sentences and return summary and keywords, with one to three keywords copied from the skills field, using only the supplied professional terms. Do not add names, places, dates, numbers or qualifications.',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string', minLength: 1, maxLength: 600 },
          keywords: {
            type: 'array',
            items: { type: 'string' },
            minItems: 1,
            maxItems: 3,
            uniqueItems: true,
          },
        },
        required: ['summary', 'keywords'],
        additionalProperties: false,
      },
      validate: (value) => {
        const { summary, keywords } = exactRecord(value, [
          'summary',
          'keywords',
        ]);
        if (
          typeof summary !== 'string' ||
          summary.length > 600 ||
          !threeSentences(summary.trim(), dto.language ?? 'en') ||
          !groundedText(summary, dto.summary + ' ' + dto.skills)
        )
          throw Error();
        return {
          summary: summary.trim(),
          keywords: matchKeywords(keywords, dto.skills),
        };
      },
    });
  }
}
