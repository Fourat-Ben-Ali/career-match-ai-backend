type Listing = {
  title: string;
  company: string;
  location: string;
  workMode: string;
  contractType: string;
  experienceLevel: string;
  skills: string[];
  qualifications: string[];
  description: string;
  relatedTitles: string[];
};
export function locations(value: string) {
  return value
    .split(';')
    .map((part) =>
      part
        .trim()
        .replace(/^home based\s*-\s*/i, 'Remote · ')
        .replace(/^office based\s*-\s*/i, 'Office · '),
    )
    .filter(Boolean);
}
const aliases = new Map(
  Object.entries({
    logiciel: 'software',
    logiciels: 'software',
    embarque: 'embedded',
    embarquee: 'embedded',
    embarques: 'embedded',
    embedded: 'embedded',
    embeded: 'embedded',
    tunisie: 'tunisia',
    تونس: 'tunisia',
    js: 'javascript',
    ts: 'typescript',
    nodejs: 'node',
    reactjs: 'react',
    golang: 'go',
    postgres: 'postgresql',
    k8s: 'kubernetes',
    jr: 'junior',
    sr: 'senior',
    developers: 'developer',
    engineers: 'engineer',
    dev: 'developer',
    développeur: 'developer',
    developpeur: 'developer',
    ingenieur: 'engineer',
    teletravail: 'remote',
    internship: 'intern',
  }),
);
function words(value: string) {
  const tokens =
    value
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/\b(front|back)[ -]+end\b/g, '$1end')
      .replace(/\bfull[ -]+stack\b/g, 'fullstack')
      .replace(/\b(node|react|vue|next)\.js\b/g, '$1')
      .replace(/\b\.?net\b/g, 'dotnet')
      .replace(/\bhome[ -]based\b/g, 'remote')
      .replace(/\bon[ -]site\b/g, 'onsite')
      .replace(/\bentry[ -]level\b/g, 'junior')
      .match(/[\p{L}\p{N}]+(?:\+\+|#)?/gu) ?? [];
  return tokens.map((t) => aliases.get(t) ?? t);
}
const noise = new Set([
  'a',
  'an',
  'the',
  'in',
  'for',
  'and',
  'jobs',
  'job',
  'at',
  'with',
  'de',
  'en',
]);
const alternate = new Map([
  ['engineer', 'developer'],
  ['developer', 'engineer'],
  ['junior', 'graduate'],
  ['graduate', 'junior'],
]);
export function searchFor(query = '') {
  const terms = [...new Set(words(query).filter((t) => !noise.has(t)))];
  return (job: Listing) => {
    if (!terms.length) return 0;
    const title = words(job.title);
    const head = new Set(title);
    const skills = new Set(words(job.skills.join(' ')));
    const company = new Set(words(job.company));
    const place = new Set(
      words(
        [
          job.location,
          job.workMode,
          job.contractType,
          job.experienceLevel === 'entry' ? 'junior' : job.experienceLevel,
        ].join(' '),
      ),
    );
    const requirements = new Set(
      words([...job.relatedTitles, ...job.qualifications].join(' ')),
    );
    let body: Set<string> | undefined;
    let score = 0;
    for (const term of terms) {
      const synonym = alternate.get(term);
      if (head.has(term)) score += 15;
      else if (company.has(term) || place.has(term)) score += 12;
      else if (skills.has(term)) score += 10;
      else if (synonym && head.has(synonym)) score += 8;
      else if (
        ['remote', 'hybrid', 'onsite', 'senior', 'junior', 'intern'].includes(
          term,
        )
      )
        return -1;
      else if (requirements.has(term)) score += 5;
      else if (
        term.length > 2 &&
        (body ??= new Set(words(job.description))).has(term)
      )
        score += 1;
      else return -1;
    }
    const phrase = terms.join(' '),
      name = title.join(' ');
    return (
      score +
      (name === phrase
        ? 40
        : (' ' + name + ' ').includes(' ' + phrase + ' ')
          ? 12
          : 0)
    );
  };
}

type PreferenceData = {
  jobTitles?: string[];
  discovery?: { includeAdjacentTitles?: boolean };
};
// A shortened final word is common when saving a partially typed title.
// Allow one omitted character in longer words, but keep short skills exact.
function nearWord(term: string, word: string) {
  if (term.length < 5 || Math.abs(term.length - word.length) !== 1)
    return false;
  const [long, short] = term.length > word.length ? [term, word] : [word, term];
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  return long.slice(i + 1) === short.slice(i);
}
export function titleFit(
  job: { title: string; relatedTitles: string[] },
  prefs: PreferenceData = {},
): number {
  let best = 0;
  const adjacent = prefs.discovery?.includeAdjacentTitles;
  for (const saved of prefs.jobTitles ?? []) {
    const terms = words(saved).filter((t) => !noise.has(t) || t === 'en');
    if (!terms.length) continue;
    for (const title of [job.title, ...job.relatedTitles]) {
      const tokens = words(title);
      if (
        adjacent &&
        terms.includes('embedded') &&
        tokens.includes('firmware') &&
        tokens.some((t) => ['engineer', 'developer'].includes(t)) &&
        terms.some((t) => ['engineer', 'developer', 'en'].includes(t))
      )
        best = Math.max(1, best);
      const hits = terms.map((term, i) =>
        tokens.some(
          (word) =>
            term === word ||
            nearWord(term, word) ||
            (i === terms.length - 1 &&
              terms.length > 1 &&
              term.length >= 2 &&
              word.startsWith(term)) ||
            (adjacent && alternate.get(term) === word),
        ),
      );
      if (hits.every(Boolean)) best = 2;
      // Keep the specialty and profession when allowing a missing modifier.
      else if (
        adjacent &&
        terms.length >= 3 &&
        hits[0] &&
        hits[hits.length - 1] &&
        hits.filter(Boolean).length >= terms.length - 1
      )
        best = Math.max(best, 1);
    }
  }
  return best;
}
