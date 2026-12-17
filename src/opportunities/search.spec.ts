import { titleFit } from './search';
import { searchFor, locations } from './search';
const job = {
  title: 'Senior Software Engineer',
  company: 'Demo',
  location: 'Home based - EMEA',
  workMode: 'remote',
  contractType: 'unknown',
  experienceLevel: 'senior',
  description: 'We use Python and JavaScript.',
  skills: ['Python', 'JavaScript'],
  qualifications: [],
  relatedTitles: [],
};
it('combines words from different fields in any order', () => {
  expect(searchFor('remote python engineer')(job)).toBeGreaterThan(0);
  expect(searchFor('engineer in EMEA with python')(job)).toBeGreaterThan(0);
  expect(searchFor('junior python')(job)).toBe(-1);
  expect(searchFor('java')(job)).toBe(-1);
});
it('ranks titles above incidental mentions and recognizes aliases', () => {
  expect(
    searchFor('python')({ ...job, title: 'Python Developer' }),
  ).toBeGreaterThan(searchFor('python')(job));
  expect(searchFor('js sr developer')(job)).toBeGreaterThan(0);
  expect(
    searchFor('back-end')({ ...job, title: 'Backend Developer' }),
  ).toBeGreaterThan(0);
  expect(locations('Home Based - EMEA; Home based - APAC')).toEqual([
    'Remote · EMEA',
    'Remote · APAC',
  ]);
});
it('recovers partial and misspelled saved engineering titles without sales false positives', () => {
  const prefs = {
    jobTitles: ['Embeded Software En'],
    discovery: { includeAdjacentTitles: true },
  };
  const fit = (title: string) => titleFit({ title, relatedTitles: [] }, prefs);
  expect(fit('Embedded Linux Senior Software Engineer')).toBe(2);
  expect(fit('Embedded Linux Field Engineer')).toBe(1);
  expect(fit('Embedded Devices Software Solution Sales Manager')).toBe(0);
  expect(fit('Senior Software Engineer')).toBe(0);
  prefs.discovery.includeAdjacentTitles = false;
  expect(fit('Embedded Linux Field Engineer')).toBe(0);
});
