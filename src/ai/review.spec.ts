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
      skills: 'Linux, Python',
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

it.each([
  ['en', 'I develop software. I use Python. I test firmware.'],
  [
    'fr',
    'Je développe des logiciels. Je travaille avec Python. Je teste des pilotes.',
  ],
] as const)(
  'accepts three distinct grounded sentences in %s',
  (language, summary) => {
    const task = reviewTask({
      ...dto,
      language,
      summary:
        language === 'fr'
          ? 'Développement logiciel. Travail avec Python et tests de pilotes.'
          : 'Developer. Tested firmware and developed software.',
    });
    expect(task.validate({ summary })).toEqual({ summary });
  },
);

it.each([
  'I use Python.',
  'I use Python. I use Python. I use Python.',
  'I use Python. I use Linux. I use C++. I develop firmware.',
  'I use Python. I use Linux. I manage a sales team.',
  'I use Python. I use Linux. I developed COBOL applications.',
  'I use Python. I use Linux. I improved firmware by 30%.',
])('refuses an invalid or unsupported summary %s', (summary) => {
  expect(() => reviewTask(dto).validate({ summary })).toThrow();
});

it.each(['Accountant', 'Comptable', 'Astronaut'])(
  'refuses the unproven target title %s',
  (headline) => {
    expect(() =>
      reviewTask({ ...dto, role: headline }).validate({ headline }),
    ).toThrow();
  },
);

it('refuses additional fields and asks for more evidence when terms are missing', () => {
  const task = reviewTask(dto);
  expect(() =>
    task.validate({ headline: 'Firmware Developer', employer: 'Unknown' }),
  ).toThrow();
  expect(() => task.checkFacts?.({ skills: 'Python' })).toThrow(
    /Add at least two/,
  );
});

it('builds a safe three-sentence summary when the model prose fails', () => {
  const result = reviewTask(dto).validate({
    summary: 'I managed a finance team.',
    skills: 'Linux, Python, C++',
  });
  expect(result.summary).toBe(
    'My skills include Linux. My profile also lists Python. I have skills in C++.',
  );
});
