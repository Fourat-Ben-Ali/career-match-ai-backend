import { convert } from 'html-to-text';
type Posting = {
  id: number;
  title: string;
  content: string;
  location: { name: string };
  absolute_url: string;
  updated_at: string;
  first_published?: string;
  application_deadline?: string;
};
const plain = (s: string) =>
  convert(s, {
    wordwrap: false,
    selectors: [{ selector: 'a', options: { ignoreHref: true } }],
  });
export function mapPosting(item: Posting) {
  if (
    !Number.isSafeInteger(item.id) ||
    !item.title ||
    !item.content ||
    !item.absolute_url.startsWith('https://')
  )
    throw Error('Invalid listing');
  const description = plain(plain(item.content)).slice(0, 24000);
  const lines = description
    .split('\n')
    .map((s) => s.trim().replace(/^\* /, ''))
    .filter((s) => s.length > 12);
  const bullets = lines.filter((s) => s.length < 300);
  const start = lines.findIndex((s) =>
    /what we are looking|what you.*bring|requirements|qualifications/i.test(s),
  );
  const qualifications =
    start >= 0
      ? lines.slice(start + 1, start + 9)
      : bullets
          .filter((s) => /experience|knowledge|degree|proficien/i.test(s))
          .slice(0, 6);
  const skills = extractSkills(item.title + ' ' + description);
  return {
    id: 'greenhouse-canonical-' + item.id,
    externalId: String(item.id),
    source: 'Greenhouse',
    isSample: false,
    active:
      !item.application_deadline ||
      Date.parse(item.application_deadline) > Date.now(),
    company: 'Canonical',
    title: item.title,
    description,
    summary: description.slice(0, 220) + '…',
    sourceUrl: item.absolute_url,
    postedAt: new Date(item.first_published || item.updated_at).toISOString(),
    location: item.location?.name || 'Unspecified',
    workMode: /remote|home based/i.test(item.location?.name)
      ? 'remote'
      : 'unknown',
    contractType: /internship/i.test(item.title) ? 'internship' : 'unknown',
    experienceLevel: /senior/i.test(item.title)
      ? 'senior'
      : /graduate|junior/i.test(item.title)
        ? 'entry'
        : 'unknown',
    salaryRange: null,
    skills,
    relatedTitles: [item.title],
    qualifications,
    responsibilities: bullets.slice(0, 3),
  };
}

export function extractSkills(text: string) {
  const skills = [
    'Python',
    'Embedded',
    'Firmware',
    'STM32',
    'FreeRTOS',
    'AUTOSAR',
    'ARM',
    'LIN',
    'SPI',
    'UART',
    'I2C',
    'Yocto',
    'Linux',
    'Kubernetes',
    'React',
    'SQL',
    'Go',
    'Rust',
    'TypeScript',
    'Docker',
    'AWS',
    'JavaScript',
    'Ubuntu',
    'OpenStack',
    'Java',
    'Sales',
    'Marketing',
    'Finance',
    'Accounting',
    'Security',
    'Cloud',
    'Design',
    'Support',
    'Management',
    'Networking',
    'QA',
  ].filter((s) =>
    new RegExp(
      '\\b' + s + '\\b',
      ['Go', 'LIN', 'ARM'].includes(s) ? '' : 'i',
    ).test(text),
  );
  if (/\bCAN\b/.test(text)) skills.push('CAN');
  if (/\bC\+\+/.test(text)) skills.push('C++');
  return skills;
}
