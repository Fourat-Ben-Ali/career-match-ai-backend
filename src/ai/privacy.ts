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

const professionTerms = [
  [
    'Software development',
    /(?<!\p{L})(?:software|applications? web|web (?:apps?|applications?)|logiciels?)(?!\p{L})/iu,
  ],
  ['Full stack', /\bfull[ -]stack\b/i],
  ['Developer', /(?<!\p{L})(?:developers?|développeu(?:r|se)s?)(?!\p{L})/iu],
  ['Engineer', /(?<!\p{L})(?:engineers?|ingénieur(?:e)?s?)(?!\p{L})/iu],
  ['Accountant', /(?<!\p{L})(?:accountants?|comptables?)(?!\p{L})/iu],
  ['API development', /\bAPIs?\b/i],
  [
    'Software drivers',
    /(?<!\p{L})(?:drivers?|pilotes?\s+logiciels?)(?!\p{L})/iu,
  ],
  [
    'Testing',
    /(?<!\p{L})(?:tests?|tested|testing|testé|validation)(?!\p{L})/iu,
  ],
  ['Documentation', /\bdocumentation\b/i],
  [
    'Deployment',
    /(?<!\p{L})(?:deploy(?:ed|ment)?|déploiement|déployé)(?!\p{L})/iu,
  ],
] as const;

const cvFields = [
  'originalHeadline',
  'originalSummary',
  'summary',
  'skills',
  'experienceHighlights',
  'projects',
  'text',
  'role',
  'matched',
  'unverified',
  'requirements',
] as const;

// Never serialize source text or caller-supplied field names. Even an identifier
// the local scrubber has never seen can only match fixed, public catalogue terms.
export function projectOllamaInput(
  input: Record<string, string>,
  scrub: (source: string) => string,
) {
  return Object.fromEntries(
    cvFields.flatMap((field) => {
      const source = input[field];
      if (typeof source !== 'string') return [];
      const text = scrub(source);
      const terms = extractSkills(text);
      if (!['skills', 'matched', 'unverified', 'text'].includes(field)) {
        for (const [term, pattern] of professionTerms) {
          if (pattern.test(text)) terms.push(term);
        }
      }
      return terms.length ? [[field, terms.join(', ')]] : [];
    }),
  );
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

const neutralWords = new Set(
  'a an and as avec au aux can ces dans de des du en et for i in is j je la le les l me mon my of on ou par pour skills sur the to un une use uses utilise using with work works working'.split(
    ' ',
  ),
);

const equivalents = [
  ['work', 'works', 'worked', 'travail', 'travaille', 'travaillé'],
  ['developer', 'développeur', 'développeuse'],
  [
    'develop',
    'developed',
    'development',
    'développe',
    'développé',
    'développement',
    'built',
    'build',
  ],
  ['engineer', 'ingénieur', 'ingénieure'],
  ['software', 'logiciel', 'logiciels', 'logicielle', 'logicielles'],
  [
    'test',
    'tests',
    'tested',
    'testing',
    'testé',
    'teste',
    'validated',
    'validation',
  ],
  ['driver', 'drivers', 'pilote', 'pilotes'],
  ['application', 'applications', 'app', 'apps'],
  ['documentation', 'documented', 'documenté'],
];

function factTokens(text: string) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+(?:\+\+|#)?/gu) ?? []).map(
    (word) => equivalents.find((group) => group.includes(word))?.[0] ?? word,
  );
}

export function groundedText(text: string, source: string) {
  const evidence = new Set(factTokens(source));
  return (
    supported(text, source) &&
    factTokens(text).every(
      (word) => evidence.has(word) || neutralWords.has(word),
    )
  );
}
