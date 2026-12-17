import { mapPosting } from './greenhouse';
import { source } from './render';
describe('Career workflow', () => {
  const raw = {
    id: 45,
    title: 'Python Developer',
    location: { name: 'Remote' },
    content: '&lt;p&gt;Experience with Linux and Python&lt;/p&gt;',
    absolute_url: 'https://example.com/jobs/45',
    updated_at: '2026-01-01T00:00:00Z',
  };
  it('keeps identity across updates and preserves unknown pay', () => {
    const first = mapPosting(raw);
    expect(first.skills).toContain('Python');
    expect(first.salaryRange).toBeNull();
    expect(first.description).not.toContain('<p>');
    const expired = mapPosting({
      ...raw,
      title: 'Changed',
      application_deadline: '2001-01-01',
    });
    expect(expired.id).toBe(first.id);
    expect(expired.active).toBe(false);
  });
  it('rejects a malformed feed entry', () => {
    expect(() => mapPosting({ ...raw, content: '' })).toThrow();
  });
  it('renders French headings without translating facts', () => {
    const tex = source(
      {
        fullName: 'Amel',
        skills: 'C++',
        experienceHighlights: 'Développement STM32',
      },
      { id: 'builtin-technical', language: 'fr' },
    );
    expect(tex).toContain('Compétences');
    expect(tex).toContain('Expérience professionnelle');
    expect(tex).toContain('Développement STM32');
    expect(tex).not.toContain('Formation');
  });
  it('escapes candidate text in built-in and personal documents', () => {
    const draft = { fullName: 'A & B', summary: '50% $5 #1' };
    for (const template of [
      { id: 'builtin-modern-minimal' },
      {
        id: 'custom',
        source: '\\begin{document}\n% CAREERMATCH_BODY\n\\end{document}',
      },
    ]) {
      const tex = source(draft, template);
      expect(tex).toContain('A \\& B');
      expect(tex).toContain('50\\% \\$5 \\#1');
    }
    expect(() =>
      source(draft, { id: 'personal', source: 'no placeholder' }),
    ).toThrow();
  });
});
