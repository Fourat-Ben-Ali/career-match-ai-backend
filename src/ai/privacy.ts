import { extractSkills } from '../greenhouse';

export function privacyFilter(identity: Record<string, unknown>) {
  const values = new Set<string>();
  function collect(obj: unknown) {
    if (!obj || typeof obj !== 'object') return;
    for (const [k, v] of Object.entries(obj)) {
      if (
        typeof v === 'string' &&
        /^(first_name|last_name|fullName|email|phone|location|company|institution|issuer|address|city|url)$/i.test(
          k,
        ) &&
        v.trim()
      ) {
        values.add(v.trim());
        if (k === 'fullName')
          for (const part of v.split(/\s+/))
            if (part.length > 1) values.add(part);
      } else collect(v);
    }
  }
  collect(identity);
  const names = [...values]
    .sort((a, b) => b.length - a.length)
    .map((v) => v.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  const known = names.length
    ? new RegExp(
        '(?<![\\p{L}\\p{N}])(?:' + names.join('|') + ')(?![\\p{L}\\p{N}])',
        'giu',
      )
    : null;
  return (s: string) => {
    const cleaned = s
      .replace(
        /^\s*(?:name|nom|address|adresse|né[e]? le|date of birth|date de naissance|cin)\s*[:=-].*$/gim,
        ' ',
      )
      .replace(
        /(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)\S+|[^\s@]+@[^\s@]+|@\w+/gi,
        ' ',
      )
      .replace(/\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\b|\d{4}-\d{2}-\d{2}\b/g, ' ')
      .replace(/\+?(?:\d[ .()/-]*){7,}\d/g, ' ');
    return (known ? cleaned.replace(known, ' ') : cleaned).trim();
  };
}
const claims = [
  /\b(?:accountant|comptable|comptabilité|accounting|comptables)\b/i,
  /\b(?:financial|finance|financier|financière)\b/i,
  /\b(?:senior|sénior)\b/i,
  /\b(?:manager|director|directeur|directrice)\b/i,
  /\b(?:expert|experte)\b/i,
  /\b(?:certified|certifié|certifiée)\b/i,
  /\b(?:engineer|ingénieur|ingénieure)\b/i,
  /\b(?:developer|développeur|développeuse)\b/i,
];
export function supported(text: string, source: string) {
  const skills = extractSkills(source);
  return (
    !claims.some((pattern) => pattern.test(text) && !pattern.test(source)) &&
    extractSkills(text).every((s) => skills.includes(s)) &&
    (text.match(/\d+(?:[.,]\d+)?%?/g) ?? []).every((n) =>
      new Set(source.match(/\d+(?:[.,]\d+)?%?/g) ?? []).has(n),
    )
  );
}
