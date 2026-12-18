import { extractSkills } from '../greenhouse';
import { groundedText } from './privacy';
import {
  exactRecord,
  matchKeywords,
  requireCvFacts,
  threeSentences,
} from './validation';
import { BadRequestException } from '@nestjs/common';
import { IsBoolean, IsString, IsIn, MaxLength } from 'class-validator';
export class CvReviewRequest {
  @IsBoolean() consent!: boolean;
  @IsIn(['en', 'fr']) language!: 'en' | 'fr';
  @IsString() @MaxLength(300) role!: string;
  @IsString() @MaxLength(800) requirements!: string;
  @IsString() @MaxLength(180) headline!: string;
  @IsString() @MaxLength(2000) summary!: string;
  @IsString() @MaxLength(2000) skills!: string;
  @IsIn(['overview', 'experienceHighlights', 'projects']) focus!:
    'overview' | 'experienceHighlights' | 'projects';
  @IsString() @MaxLength(3000) excerpt!: string;
}
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
function summaryFromSkills(skills: string[], language: 'en' | 'fr') {
  const recognized = skills.filter((skill) =>
    extractSkills(skill).some(
      (term) => term.toLowerCase() === skill.toLowerCase(),
    ),
  );
  const [first, second, third] = recognized;
  if (!first || !second || !third) return;
  return language === 'fr'
    ? 'Mes compétences incluent ' +
        first +
        '. Mon profil comprend aussi ' +
        second +
        '. Je dispose également de compétences en ' +
        third +
        '.'
    : 'My skills include ' +
        first +
        '. My profile also lists ' +
        second +
        '. I have skills in ' +
        third +
        '.';
}

export function reviewTask(dto: CvReviewRequest) {
  const overview = dto.focus === 'overview';
  const evidence = overview
    ? [dto.headline, dto.summary, dto.skills].join(' ')
    : dto.excerpt;
  if (!evidence.trim())
    throw new BadRequestException(
      'Add your own CV details before requesting suggestions.',
    );
  const input: Record<string, string> = {};
  if (overview)
    Object.assign(input, {
      originalHeadline: dto.headline,
      originalSummary: dto.summary,
      skills: dto.skills,
    });
  else input[dto.focus] = dto.excerpt;
  if (Buffer.byteLength(JSON.stringify(input)) > 6000)
    throw new BadRequestException(
      'Shorten the selected CV text before trying again.',
    );
  const limits: Record<string, number> = overview
    ? { headline: 180, summary: 600, skills: 2000, tip: 320 }
    : { rewrite: 3000 };
  const instructions = overview
    ? dto.language === 'fr'
      ? 'Tu es rédacteur de CV. Écris uniquement en français. Rédige à partir des termes professionnels fournis, sans inventer de faits ni de contexte. Le poste visé et ses mots-clés ne prouvent aucune compétence. headline et summary sont un titre précis et trois phrases professionnelles affirmatives, sans questions. skills contient trois compétences du candidat recopiées exactement et séparées par des virgules. Seul tip contient une question pour améliorer le CV.'
      : 'Write in English using only the supplied professional terms, without inferring missing context. Target role and listing keywords are not evidence. Write a stronger headline and three concise declarative sentences for the summary. Return the three most relevant existing skills verbatim separated by commas. Only tip should be a question about a detail that could improve the CV.'
    : dto.language === 'fr'
      ? 'Rédige une ligne de CV en français à partir des termes professionnels fournis. Décris uniquement le travail attesté par ces termes. N’ajoute aucun nom, lieu, date, chiffre ni résultat. Renvoie la phrase dans rewrite.'
      : 'Write one concise English CV bullet using only the supplied professional terms. Do not add names, places, dates, numbers or results. Return a statement only in rewrite.';
  return {
    input,
    checkFacts: overview ? requireCvFacts : undefined,
    instructions,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: Object.keys(limits),
      properties: Object.fromEntries(
        Object.entries(limits).map(([k, n]) => [
          k,
          { type: 'string', maxLength: n },
        ]),
      ),
    },
    validate(value: unknown) {
      const data = exactRecord(value, Object.keys(limits));
      const out: Record<string, string> = {};
      let verifiedKeywords: string[] = [];
      const numbers = new Set(evidence.match(/\d+(?:[.,]\d+)?%?/g));
      for (const [key, limit] of Object.entries(limits)) {
        const raw = data[key];
        if (typeof raw !== 'string' || !raw.trim() || raw.length > limit)
          continue;
        const text = clean(raw);
        if (key === 'summary' && !threeSentences(text, dto.language)) continue;
        if (
          ['headline', 'summary', 'rewrite'].includes(key) &&
          !groundedText(text, evidence)
        )
          continue;
        if (key !== 'tip' && text.includes('?')) continue;
        if (key === 'rewrite' && [...numbers].some((n) => !text.includes(n)))
          continue;
        if (key === 'skills') {
          const skills = dto.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          let order: string[];
          try {
            verifiedKeywords = matchKeywords(text.split(','), dto.skills);
            order = verifiedKeywords.map((skill) => skill.toLowerCase());
          } catch {
            continue;
          }
          const rank = (s: string) => {
            const i = order.indexOf(s.toLowerCase());
            return i < 0 ? Infinity : i;
          };
          const sorted = skills.slice().sort((a, b) => rank(a) - rank(b));
          if (sorted.some((s, i) => s !== skills[i]))
            out.skills = sorted.join(', ');
        } else if (key !== 'tip' || text.endsWith('?')) {
          if (
            text !==
            clean(
              key === 'rewrite'
                ? dto.excerpt
                : key === 'headline'
                  ? dto.headline
                  : dto.summary,
            )
          )
            out[key] =
              key === 'tip'
                ? dto.language === 'fr'
                  ? 'Quel exemple précis pouvez-vous ajouter à votre CV ?'
                  : 'What specific example can you add to your CV?'
                : text;
        }
      }
      if (overview && !out.summary) {
        const fallback = summaryFromSkills(verifiedKeywords, dto.language);
        if (
          fallback &&
          fallback !== clean(dto.summary) &&
          threeSentences(fallback, dto.language)
        )
          out.summary = fallback;
      }
      if (!Object.keys(out).length) throw Error();
      return out;
    },
  };
}
