import 'reflect-metadata';
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));
jest.mock('typeorm', () => ({ DataSource: class {} }));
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
    const call = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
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
    for (const content of ['broken', '{}', '{"summary":"text","extra":1}']) {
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
  it('reports a timeout without leaking input', async () => {
    query.mockResolvedValue([{}]);
    jest.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('SQL'));
    await expect(service().generate('u', true, task)).rejects.toMatchObject({
      status: 504,
    });
  });
});
