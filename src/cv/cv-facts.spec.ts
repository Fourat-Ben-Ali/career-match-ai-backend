import { PDFDocument } from 'pdf-lib';
import { extractPdf } from './extract-pdf';
import { aiTask, suggestions } from './cv-facts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('CV extraction', () => {
  it('keeps supported facts, with no invented skills or unmatched employers', () => {
    const task = aiTask('Skills: TypeScript\nEngineer at Example Labs');
    expect(
      task.validate({
        items: [
          { kind: 'skill', value: 'TypeScript', organization: '' },
          { kind: 'skill', value: 'SQL', organization: '' },
          { kind: 'experience', value: 'Engineer', organization: 'Other Labs' },
        ],
      }),
    ).toEqual([
      {
        kind: 'skill',
        value: 'TypeScript',
        source: 'Skills: TypeScript',
        organization: '',
      },
    ]);
  });
  it('handles plain text PDFs and preserves evidence for overlapping roles', async () => {
    const doc = await PDFDocument.create();
    doc
      .addPage()
      .drawText(
        'Sam Rivers\nsam@example.com\nSkills: SQL, SQL, React\nExperience\nEngineer at Alpha | 2021-03 - 2023-04\nEngineer at Beta | 2022-01 - 2024-02\nEducation\nBSc at School',
        { x: 20, y: 700, size: 12 },
      );
    const result = await extractPdf(Buffer.from(await doc.save()));
    expect(result.status).toBe('ready');
    const rows = suggestions(result.text);
    expect(
      rows.filter((r) => r.kind === 'experience').map((r) => r.organization),
    ).toEqual(['Alpha', 'Beta']);
    expect(rows.filter((r) => r.kind === 'skill')).toHaveLength(2);
    expect(rows.find((r) => r.kind === 'education')?.organization).toBe(
      'School',
    );
    expect(rows.find((r) => r.kind === 'email')?.value).toBe('sam@example.com');
  }, 30000);
  it('identifies image-only, encrypted and malformed documents', async () => {
    const doc = await PDFDocument.create();
    const png = await doc.embedPng(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+AvzZAAAAAElFTkSuQmCC',
    );
    doc.addPage().drawImage(png, { width: 100, height: 100 });
    expect((await extractPdf(Buffer.from(await doc.save()))).status).toBe(
      'empty',
    );
    expect(
      (
        await extractPdf(
          readFileSync(join(__dirname, '../../test/fixtures/locked.pdf')),
        )
      ).status,
    ).toBe('locked');
    expect((await extractPdf(Buffer.from('%PDF-broken'))).status).toBe(
      'unreadable',
    );
  }, 65000);
});
