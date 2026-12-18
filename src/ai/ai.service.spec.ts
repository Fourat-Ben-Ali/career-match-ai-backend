import 'reflect-metadata';
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));
jest.mock('../auth/jwt-auth.guard', () => ({ JwtAuthGuard: class {} }));
jest.mock('typeorm', () => ({ DataSource: class {} }));
import { AiController } from './ai.controller';
import { CareerController } from '../career.controller';
import { aiTask } from '../cv/cv-facts';
import { AiService } from './ai.service';
import { validateSummary } from './summary';
import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
describe('local AI', () => {
  const task = {
    instructions: 'Summarize',
    input: { summary: 'SQL' },
    schema: {},
    validate: validateSummary,
  };
  const query = jest.fn();
  const service = (enabled = 'true') =>
    new AiService(
      {
        get: (key: string) => (key === 'AI_ENABLED' ? enabled : undefined),
      } as unknown as ConfigService,
      { query } as unknown as DataSource,
    );
  afterEach(() => {
    jest.restoreAllMocks();
    query.mockReset();
  });
  it('requires consent and configuration before charging quota', async () => {
    await expect(service().generate('u', false, task)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      service('false').generate('u', true, task),
    ).rejects.toMatchObject({ status: 503 });
    expect(query).not.toHaveBeenCalled();
  });
  it('removes known identifiers before calling Ollama and rejects returned contacts', async () => {
    query
      .mockResolvedValueOnce([
        {
          first_name: 'Ada',
          data: { experience: [{ company: 'Example Labs' }] },
        },
      ])
      .mockResolvedValue([{ requests: 1 }]);
    const call = jest.spyOn(global, 'fetch').mockResolvedValueOnce(
      Response.json({
        done: true,
        message: {
          content: JSON.stringify({ summary: 'contact@example.org' }),
        },
      }),
    );
    await expect(
      service().generate('u', true, {
        ...task,
        input: { summary: 'Ada Example Labs +216 22 333 444 SQL' },
      }),
    ).rejects.toMatchObject({ status: 502 });
    expect(call.mock.calls[0][1]?.body).not.toMatch(/Ada|Example Labs|333/);
    expect(call.mock.calls[0][1]?.body).toContain('SQL');
  });

  const privateMarkers = [
    'Zelphira Crowmere',
    'Orchidmere Laboratories',
    'Violetbridge Institute',
    '17 Rue du Cèdre',
    '29/06/1997',
    '07461582',
    '+216 28 614 352',
    'courrier (chez) preuve (point) exemple',
    'https://example.org/private-cv',
    'زلفيرا',
    'SecretExampleOwner',
  ];
  const privateText = privateMarkers.join(' · ');
  const user = { id: 'SecretExampleOwner', email: 'owner@example.org' };
  const cv = {
    consent: true,
    language: 'fr' as const,
    role: privateText,
    requirements: privateText,
    headline: 'Software developer ' + privateText,
    summary: 'Software testing ' + privateText,
    skills: 'TypeScript, SQL, ' + privateText,
    focus: 'overview' as const,
    excerpt: '',
  };

  function capture(reply: unknown) {
    query.mockResolvedValue([{ requests: 1 }]);
    return jest.spyOn(global, 'fetch').mockImplementation(async (_, init) => {
      const body = String(init?.body);
      for (const fragment of privateMarkers)
        expect(body).not.toContain(fragment);
      expect(body).not.toContain(user.email);
      return Response.json({
        done: true,
        message: { content: JSON.stringify(reply) },
      });
    });
  }

  function prompt(call: jest.SpiedFunction<typeof fetch>) {
    const body = JSON.parse(String(call.mock.calls[0][1]?.body));
    return JSON.parse(body.messages[1].content);
  }

  it('projects CV overview fields before sending the full request', async () => {
    const call = capture({
      headline: 'TypeScript developer',
      summary: 'Développement logiciel et tests.',
    });
    await expect(
      new AiController(service()).review(user, cv),
    ).resolves.toMatchObject({
      headline: 'TypeScript developer',
    });
    expect(prompt(call)).toEqual({
      originalHeadline: 'Software development, Developer',
      originalSummary: 'Software development, Testing',
      skills: 'SQL, TypeScript',
    });
  });

  it.each(['experienceHighlights', 'projects'] as const)(
    'projects only the selected %s text',
    async (focus) => {
      const call = capture({ rewrite: 'Tests de logiciels.' });
      await expect(
        new AiController(service()).review(user, {
          ...cv,
          focus,
          excerpt:
            'Tested software with SQL. ' +
            privateMarkers[0] +
            ' ' +
            privateMarkers[1],
        }),
      ).resolves.toEqual({ rewrite: 'Tests de logiciels.' });
      expect(prompt(call)).toEqual({
        [focus]: 'SQL, Software development, Testing',
      });
    },
  );

  it('projects the older summary endpoint and PDF import', async () => {
    const result = {
      summary:
        'Je teste des logiciels. Je teste avec TypeScript. Je teste avec SQL.',
      keywords: ['SQL'],
    };
    const call = capture(result);
    await expect(
      new AiController(service()).summary(user, cv),
    ).resolves.toEqual(result);
    expect(prompt(call)).toEqual({
      summary: 'Software development, Testing',
      skills: 'SQL, TypeScript',
    });
    call.mockClear().mockResolvedValueOnce(
      Response.json({
        done: true,
        message: {
          content:
            '{"items":[{"kind":"skill","value":"TypeScript","organization":""}]}',
        },
      }),
    );
    await expect(
      service().generate(user.id, true, aiTask(privateText + '\nTypeScript')),
    ).resolves.toMatchObject([{ value: 'TypeScript' }]);
    expect(prompt(call)).toEqual({ text: 'TypeScript' });
  });

  it('keeps free-form listing skills out of both the prompt and the JSON schema', async () => {
    const call = capture({ skill: 'TypeScript' });
    const controller = new CareerController(
      { query } as unknown as DataSource,
      service(),
    );
    jest.spyOn(controller, 'preview').mockResolvedValue({
      input: {
        role: 'Developer ' + privateText,
        requirements: 'TypeScript ' + privateText,
        matched: 'typescript',
        unverified: privateText,
      },
      matched: ['typescript'],
      missing: [privateText],
      revision: 'revision',
    });
    await expect(
      controller.fit(user, { job: 'job', revision: 'revision', consent: true }),
    ).resolves.toMatchObject({ skill: 'typescript' });
    const body = JSON.parse(String(call.mock.calls[0][1]?.body));
    expect(body.format.properties.skill.enum).toEqual(['TypeScript']);
    expect(prompt(call)).toEqual({
      role: 'Developer',
      matched: 'TypeScript',
      requirements: 'TypeScript',
    });
  });

  it('skips the model and quota when the only recognized term is in an unknown field', async () => {
    const call = capture({});
    await expect(
      service().generate(user.id, true, {
        ...task,
        input: { summary: privateText, [privateText]: 'TypeScript' },
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(call).not.toHaveBeenCalled();
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('stops at the daily cap', async () => {
    query.mockResolvedValue([]);
    const call = jest.spyOn(global, 'fetch');
    await expect(service().generate('u', true, task)).rejects.toMatchObject({
      status: 429,
    });
    expect(call).not.toHaveBeenCalled();
  });
  it('accepts only complete structured responses', async () => {
    query.mockResolvedValue([{ requests: 1 }]);
    const call = jest.spyOn(global, 'fetch');
    for (const content of [
      'broken',
      'null',
      '{}',
      '{"summary":"text","extra":1}',
    ]) {
      call.mockResolvedValueOnce(
        Response.json({ done: true, message: { content } }),
      );
      await expect(service().generate('u', true, task)).rejects.toMatchObject({
        status: 502,
      });
    }
    call.mockResolvedValueOnce(
      Response.json({
        done: true,
        message: { content: '{"summary":"SQL skills"}' },
      }),
    );
    await expect(service().generate('u', true, task)).resolves.toEqual({
      summary: 'SQL skills',
    });
    expect(call).toHaveBeenCalledWith(
      'http://127.0.0.1:11434/api/chat',
      expect.anything(),
    );
  });
  it('returns 503 when Ollama cannot be reached', async () => {
    query.mockResolvedValue([{ requests: 1 }]);
    jest
      .spyOn(global, 'fetch')
      .mockRejectedValue(new TypeError('fetch failed'));
    await expect(service().generate('u', true, task)).rejects.toMatchObject({
      status: 503,
    });
  });

  it('reports a timeout without leaking input', async () => {
    query.mockResolvedValue([{}]);
    jest.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('SQL'));
    await expect(service().generate('u', true, task)).rejects.toMatchObject({
      status: 504,
    });
  });
});
