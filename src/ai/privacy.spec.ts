import { privacyFilter } from './privacy';
import { reviewTask } from './review';
import { aiTask } from '../cv/cv-facts';
it('filters profile fields and unregistered contacts', () => {
  const clean = privacyFilter({
    first_name: 'Inès',
    data: { experience: [{ company: 'A+B Labs' }], location: 'Paris' },
  });
  expect(
    clean(
      'Inès A+B Labs Paris +216 22 333 444 me@example.org https://example.org SQL',
    ),
  ).toBe('SQL');
});
it('sends only catalog terms for PDF extraction', () => {
  expect(
    aiTask('Example Person\nuser@example.org\nTypeScript').input.text,
  ).toBe('TypeScript');
});
it('separates targets and candidate evidence', () => {
  const task = reviewTask({
    consent: true,
    role: 'Accountant',
    requirements: 'Finance',
    language: 'fr',
    headline: 'Full Stack Developer',
    summary: 'Applications web',
    skills: 'React',
    focus: 'overview',
    excerpt: '',
  });
  expect(JSON.stringify(task.input)).not.toMatch(/Accountant|Finance/);
  expect(() =>
    task.validate({
      headline: 'Accountant',
      summary: 'Expert en comptabilité et finance',
      tip: 'AWS ?',
    }),
  ).toThrow();
});
