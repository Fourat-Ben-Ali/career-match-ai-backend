import { inMarket } from './market';
import { titleFit } from './search';
it('separates local roles from remote listings and ambiguous regions', () => {
  const local = { workMode: 'hybrid', location: 'Tunis, Tunisie' };
  expect(inMarket(local, 'tn')).toBe(true);
  expect(inMarket({ ...local, country: 'FR' }, 'tn')).toBe(false);
  expect(inMarket({ ...local, workMode: 'remote' }, 'tn-remote')).toBe(true);
  for (const location of ['EMEA', 'Worldwide']) {
    const job = { location, workMode: 'remote' };
    expect(inMarket(job, 'tn')).toBe(false);
    expect(inMarket(job, 'tn-remote')).toBe(false);
    expect(inMarket(job, 'regional')).toBe(true);
  }
});
it('recognizes bilingual and related embedded engineering titles', () => {
  const prefs = {
    jobTitles: ['Embeded Software En'],
    discovery: { includeAdjacentTitles: true },
  };
  expect(
    titleFit(
      { title: 'Ingénieur logiciel embarqué', relatedTitles: [] },
      prefs,
    ),
  ).toBe(2);
  expect(
    titleFit({ title: 'Firmware engineer', relatedTitles: [] }, prefs),
  ).toBe(1);
  expect(
    titleFit(
      { title: 'Embedded software sales manager', relatedTitles: [] },
      prefs,
    ),
  ).toBe(0);
});
