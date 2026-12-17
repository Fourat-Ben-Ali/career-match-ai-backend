import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IsBoolean, IsString, MaxLength, Matches } from 'class-validator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';
export class SummaryRequest {
  @IsBoolean() consent!: boolean;
  @IsString() @Matches(/\S/) @MaxLength(160) role!: string;
  @IsString() @MaxLength(2000) skills!: string;
  @IsString() @MaxLength(2000) summary!: string;
}
import { validateSummary } from './summary';
@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private ai: AiService) {}
  @Get('status') status() {
    return this.ai.status();
  }
  @Post('resume-summary') summary(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SummaryRequest,
  ) {
    return this.ai.generate(user.id, dto.consent, {
      input: { role: dto.role, skills: dto.skills, summary: dto.summary },
      instructions:
        'Write a concise resume summary of up to three sentences in the language of the original summary. Use only supplied skills and summary facts. The role is a target, never evidence of experience. Never invent dates, metrics, qualifications or employers.',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string', minLength: 1, maxLength: 2000 },
        },
        required: ['summary'],
        additionalProperties: false,
      },
      validate: validateSummary,
    });
  }
}
