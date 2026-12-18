import { BadRequestException } from '@nestjs/common';

export function exactRecord(value: unknown, fields: readonly string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error();
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => !fields.includes(key))) throw Error();
  return record;
}

export function threeSentences(text: string, language: 'en' | 'fr') {
  const sentences = Array.from(
    new Intl.Segmenter(language, { granularity: 'sentence' }).segment(text),
    (item) => item.segment.trim(),
  );
  return (
    sentences.length === 3 &&
    new Set(sentences.map((s) => s.toLowerCase())).size === 3 &&
    sentences.every(
      (s) => /[\p{L}\p{N}]/u.test(s) && s.endsWith('.') && !/[!?…]/.test(s),
    )
  );
}

export function requireCvFacts(facts: Record<string, string>) {
  const terms = new Set(
    Object.values(facts).flatMap((value) => value.split(', ')),
  );
  if (terms.size < 2)
    throw new BadRequestException(
      'Add at least two recognized professional details, such as a skill and a work activity.',
    );
}

export function matchKeywords(value: unknown, source: string) {
  if (!Array.isArray(value) || !value.length || value.length > 3) throw Error();
  const sourceWords = source
    .split(',')
    .map((word) => word.trim())
    .filter(Boolean);
  const matches: string[] = [];
  for (const word of value) {
    if (typeof word !== 'string') throw Error();
    const original = sourceWords.find(
      (candidate) => candidate.toLowerCase() === word.trim().toLowerCase(),
    );
    if (!original || matches.includes(original)) throw Error();
    matches.push(original);
  }
  return matches;
}
