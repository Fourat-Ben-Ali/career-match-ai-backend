export type Extraction = {
  needsOcr?: boolean;
  status: 'ready' | 'locked' | 'unreadable' | 'empty' | 'limit';
  text: string;
};
const fields = [
  'fullName',
  'headline',
  'location',
  'email',
  'phone',
  'skill',
  'experience',
  'education',
] as const;
type Kind = (typeof fields)[number];
export type Fact = {
  kind: Kind;
  value: string;
  organization: string;
  source: string;
};
const normalize = (s: string) => s.replace(/\s+/g, ' ').trim();
const key = (s: string) => normalize(s).toLowerCase();

export function suggestions(text: string) {
  const rows: Fact[] = [];
  const lines = text.split('\n').map(normalize).filter(Boolean);
  function add(kind: Kind, value: string, source: string, organization = '') {
    if (
      rows.length >= 100 ||
      !value.trim() ||
      value.length > 200 ||
      organization.length > 200
    )
      return;
    if (
      rows.some(
        (row) =>
          row.kind === kind &&
          key(row.value) === key(value) &&
          key(row.organization) === key(organization),
      )
    )
      return;
    rows.push({
      kind,
      value: value.trim(),
      source,
      organization: organization.trim(),
    });
  }
  let section = '';
  for (const [i, line] of lines.entries()) {
    const heading = line.match(
      /^(skills|technical skills|compétences|experience|work experience|professional experience|expérience|education|formation|projects|languages|summary|certifications)\s*:?\s*$/i,
    );
    if (heading) {
      section = heading[1].toLowerCase();
      continue;
    }
    if (line.length > 2000) continue;
    const email = line.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
    if (email) add('email', email[0], line);
    const phone = line.match(/(?:\+?\d[\d(). -]{6,}\d)/)?.[0];
    if (
      phone &&
      phone.replace(/\D/g, '').length >= 9 &&
      !/^\d{4}-\d{2}/.test(phone)
    )
      add('phone', phone, line);
    const labeled = line.match(
      /^(name|full name|nom|headline|location|ville|adresse|title)\s*:\s*(.+)$/i,
    );
    if (labeled)
      add(
        /name|nom/i.test(labeled[1])
          ? 'fullName'
          : /title|headline/i.test(labeled[1])
            ? 'headline'
            : 'location',
        labeled[2],
        line,
      );
    else if (
      i === 0 &&
      /^[\p{L}'’-]+(?: [\p{L}'’-]+){1,4}$/u.test(line) &&
      !/resume|curriculum vitae|developer|engineer|designer/i.test(line)
    )
      add('fullName', line, line);
    else if (
      i === 1 &&
      !email &&
      !phone &&
      !section &&
      line.length <= 100 &&
      /engineer|developer|designer|manager|analyst|consultant|scientist|ingénieur|développeur|specialist/i.test(
        line,
      )
    )
      add('headline', line, line);
    const skillList =
      line.match(/^(?:skills|technical skills|compétences)\s*:\s*(.+)/i)?.[1] ??
      (/skills|compétences/.test(section) && line.length < 300 ? line : '');
    if (skillList && !email && !phone)
      for (const value of skillList.split(/[,;•|]/)) add('skill', value, line);
    const parts = line
      .replace(/^(experience|education)\s*:\s*/i, '')
      .split(/\s+(?:at|@|chez|\||—|–|-)\s+/i);
    if (parts.length >= 2) {
      if (
        /experience|expérience/.test(section) ||
        /^experience\s*:/i.test(line)
      )
        add('experience', parts[0], line, parts[1]);
      if (/education|formation/.test(section) || /^education\s*:/i.test(line))
        add('education', parts[0], line, parts[1]);
    }
    if (rows.length >= 100) break;
  }
  return rows.slice(0, 100);
}

export function aiTask(text: string) {
  return {
    instructions:
      'Extract only explicit CV facts. Copy exact substrings from the input. One item per skill. For experience use job title as value and employer as organization. For education use qualification and school. For other kinds use empty organization. Never infer dates, seniority or missing facts. Omit unknowns. Return at most 10 items.',
    input: { text },
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['kind', 'value', 'organization'],
            properties: {
              kind: { type: 'string', enum: fields },
              value: { type: 'string' },
              organization: { type: 'string' },
            },
          },
        },
      },
    },
    validate: (data: unknown) => {
      if (
        !data ||
        typeof data !== 'object' ||
        !('items' in data) ||
        !Array.isArray(data.items) ||
        data.items.length > 10
      )
        throw new Error();
      const facts: Fact[] = [];
      const lines = text.split('\n').map(normalize).filter(Boolean);
      for (const item of data.items) {
        if (
          !item ||
          !fields.includes(item.kind) ||
          typeof item.value !== 'string' ||
          typeof item.organization !== 'string'
        )
          throw new Error();
        const pair = ['education', 'experience'].includes(item.kind);
        const value = normalize(item.value),
          organization = normalize(item.organization);
        if (
          !value ||
          value.length > 200 ||
          organization.length > 200 ||
          pair !== Boolean(organization)
        )
          continue;
        const index = lines.findIndex((l) => key(l).includes(key(value)));
        if (index < 0) continue;
        let source = lines[index];
        if (pair && !key(source).includes(key(organization))) {
          const neighbor = [lines[index - 1], lines[index + 1]].find(
            (l) => l && key(l).includes(key(organization)),
          );
          if (!neighbor) continue;
          source += '\n' + neighbor;
        }
        facts.push({ kind: item.kind, value, organization, source });
      }
      return facts;
    },
  };
}
