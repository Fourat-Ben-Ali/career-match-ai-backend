import { reviewTask, type CvReviewRequest } from './review';
const dto: CvReviewRequest = {
  consent: true,
  role: 'Engineer',
  language: 'en',
  requirements: 'Java',
  headline: 'Developer',
  skills: 'C++, Python, Linux',
  summary: 'Built firmware',
  focus: 'overview',
  excerpt: '',
};
it('only reorders existing skills and drops unsupported numbers', () => {
  expect(
    reviewTask(dto).validate({
      skills: 'Linux, Java, Python',
      summary: '10 years of experience',
      headline: 'Firmware developer',
    }),
  ).toEqual({ skills: 'Linux, Python, C++', headline: 'Firmware developer' });
});
it('isolates the selected excerpt and rejects an empty request', () => {
  const task = reviewTask({
    ...dto,
    focus: 'projects',
    excerpt: 'Tested 3 boards',
  });
  expect(task.input.summary).toBeUndefined();
  expect(task.validate({ rewrite: 'Validated 3 boards' })).toEqual({
    rewrite: 'Validated 3 boards',
  });
  expect(() => reviewTask({ ...dto, focus: 'projects' })).toThrow();
});

it('rejects coaching questions in CV entries', () => {
  expect(() =>
    reviewTask({ ...dto, focus: 'projects', excerpt: 'Wrote tests' }).validate({
      rewrite: 'How many tests did you write?',
    }),
  ).toThrow();
});
