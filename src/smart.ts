import { convert } from 'html-to-text';
import { extractSkills } from './greenhouse';
export const boards = ['Devoteam', 'SopraSteria1', 'Inetum2'] as const;
type Board = (typeof boards)[number];
type Post = {
  id: string;
  name: string;
  company: { name: string };
  releasedDate: string;
  active: boolean;
  postingUrl: string;
  location: {
    country: string;
    city?: string;
    region?: string;
    remote?: boolean;
    hybrid?: boolean;
    fullLocation?: string;
  };
  jobAd: { sections: Record<string, { text?: string }> };
  typeOfEmployment?: { label?: string };
  experienceLevel?: { id: string };
};
export function mapTunisia(board: Board, post: Post) {
  const loc = post.location;
  if (
    loc.country.toLowerCase() !== 'tn' ||
    !post.name ||
    !post.company.name ||
    !post.postingUrl.startsWith('https://jobs.smartrecruiters.com/') ||
    !/^\d+$/.test(post.id)
  )
    throw Error('Invalid Tunisia posting');
  const section = (key: string) =>
    convert(post.jobAd.sections[key]?.text ?? '', { wordwrap: false }).trim();
  const duties = section('jobDescription'),
    requirements = section('qualifications');
  const description = [duties, requirements, section('additionalInformation')]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 24000);
  const lines = (s: string) =>
    s
      .split('\n')
      .map((x) => x.trim().replace(/^\* /, ''))
      .filter(Boolean)
      .slice(0, 8);
  const contract = post.typeOfEmployment?.label?.toLowerCase();
  const level = post.experienceLevel?.id;
  return {
    id: 'smart-' + board + '-' + post.id,
    externalId: post.id,
    board,
    source: 'SmartRecruiters',
    country: 'TN',
    city: loc.city,
    region: loc.region,
    originalLocation: loc.fullLocation,
    isSample: false,
    active: post.active === true,
    company: post.company.name,
    title: post.name,
    sourceUrl: post.postingUrl,
    postedAt: new Date(post.releasedDate).toISOString(),
    location: [loc.city, 'Tunisia'].filter(Boolean).join(', '),
    workMode: loc.hybrid
      ? 'hybrid'
      : loc.remote
        ? 'remote'
        : loc.remote === false && loc.hybrid === false
          ? 'on-site'
          : 'unknown',
    contractType:
      contract &&
      [
        'full-time',
        'part-time',
        'contract',
        'temporary',
        'internship',
      ].includes(contract)
        ? contract
        : 'unknown',
    experienceLevel:
      level === 'entry_level'
        ? 'entry'
        : level === 'executive'
          ? 'executive'
          : /senior|sénior/i.test(post.name)
            ? 'senior'
            : 'unknown',
    salaryRange: null,
    description,
    summary: (description || post.name).slice(0, 220),
    skills: extractSkills(post.name + ' ' + description),
    relatedTitles: [post.name],
    qualifications: lines(requirements),
    responsibilities: lines(duties),
  };
}
export async function fetchBoard(board: Board) {
  const base =
    'https://api.smartrecruiters.com/v1/companies/' + board + '/postings';
  const signal = AbortSignal.timeout(90000);
  async function get(path: string) {
    const response = await fetch(base + path, { signal, redirect: 'error' });
    if (!response.ok) throw Error('Unavailable board');
    return response.json();
  }
  const ids = new Set<string>();
  let total = 0;
  do {
    const page = await get('?country=tn&limit=100&offset=' + ids.size);
    if (
      !Number.isInteger(page.totalFound) ||
      page.totalFound < 1 ||
      page.totalFound > 1000 ||
      !page.content?.length ||
      (total && total !== page.totalFound)
    )
      throw Error('Incomplete feed');
    total = page.totalFound;
    for (const row of page.content) {
      if (
        row.location.country.toLowerCase() !== 'tn' ||
        !/^\d+$/.test(row.id) ||
        ids.has(row.id)
      )
        throw Error('Unexpected listing');
      ids.add(row.id);
    }
  } while (ids.size < total);
  if (ids.size !== total) throw Error('Incomplete pagination');
  const pending = Array.from(ids),
    jobs: ReturnType<typeof mapTunisia>[] = [];
  for (let i = 0; i < pending.length; i += 3) {
    jobs.push(
      ...(await Promise.all(
        pending.slice(i, i + 3).map(async (id) => {
          const post = await get('/' + id);
          if (post.id !== id || post.active !== true)
            throw Error('Stale posting');
          return mapTunisia(board, post);
        }),
      )),
    );
  }
  return jobs;
}
