import { supported } from './privacy';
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
      ? 'Tu es rédacteur de CV. Écris uniquement en français. Reformule les faits du candidat sans rien inventer. Le poste visé et ses mots-clés ne prouvent aucune compétence. headline et summary sont un titre précis et trois phrases professionnelles affirmatives, sans questions. skills contient trois compétences du candidat recopiées exactement et séparées par des virgules. Seul tip contient une question pour améliorer le CV.'
      : 'Rewrite the CV in English using only candidate facts. Target role and listing keywords are not evidence. Write a stronger headline and three concise declarative sentences for the summary. Return the three most relevant existing skills verbatim separated by commas. Only tip should be a question about a detail that could improve the CV.'
    : dto.language === 'fr'
      ? 'Traduis et reformule le texte fourni en une ligne de CV en français. Utilise un groupe nominal décrivant le travail réalisé, sans pronom, sans question, sans conseil. Reste fidèle au contexte technique. En informatique, drivers signifie pilotes logiciels. Conserve tous les chiffres et noms techniques. Ne rajoute aucun fait. Renvoie la phrase dans rewrite.'
      : 'Rewrite the supplied text as one concise English CV bullet starting with an action verb. Preserve technical terms, names and numbers. Never add details or results. Return a statement only in rewrite. No questions, advice, bullet symbol or first person.';
  return {
    input,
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
      if (!value || typeof value !== 'object') throw Error();
      const data = value as Record<string, unknown>,
        out: Record<string, string> = {};
      const numbers = new Set(evidence.match(/\d+(?:[.,]\d+)?%?/g));
      for (const [key, limit] of Object.entries(limits)) {
        const raw = data[key];
        if (typeof raw !== 'string' || !raw.trim() || raw.length > limit)
          continue;
        const text = clean(raw);
        if (key !== 'skills' && !supported(text, evidence)) continue;
        if (key !== 'tip' && text.includes('?')) continue;
        if (key === 'rewrite' && [...numbers].some((n) => !text.includes(n)))
          continue;
        if (key === 'skills') {
          const skills = dto.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const order = text.split(',').map((s) => s.trim().toLowerCase());
          const rank = (s: string) => {
            const i = order.indexOf(s.toLowerCase());
            return i < 0 ? Infinity : i;
          };
          const sorted = skills.slice().sort((a, b) => rank(a) - rank(b));
          if (sorted.some((s, i) => s !== skills[i]))
            out.skills = sorted.join(', ');
        } else if (
          key === 'tip' ||
          !(text.match(/\d+(?:[.,]\d+)?%?/g) ?? []).some((n) => !numbers.has(n))
        ) {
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
            out[key] = text;
        }
      }
      if (!Object.keys(out).length) throw Error();
      return out;
    },
  };
}
