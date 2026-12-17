import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, copyFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { createWorker } from 'tesseract.js';
import { PDFParse } from 'pdf-parse';
import type { Extraction } from './cv-facts';

async function read(workerData: Buffer, ocr: boolean): Promise<Extraction> {
  const parser = new PDFParse({ data: workerData, verbosity: 0 });
  try {
    const result = await parser.getText({ first: 25 });
    if (result.total > 25) return { status: 'limit', text: '' };
    const blank = (s: string) => !/[\p{L}\p{N}]/u.test(s);
    const needsOcr = result.pages.some((p) => blank(p.text));
    if (ocr && needsOcr) {
      const langPath = mkdtempSync(join(tmpdir(), 'career-ocr-'));
      const names = ['eng', 'fra'].map((code) => code + '.traineddata.gz');
      const worker = await (async () => {
        try {
          for (const name of names)
            copyFileSync(
              require.resolve(
                '@tesseract.js-data/' + name.slice(0, 3) + '/4.0.0/' + name,
              ),
              join(langPath, name),
            );
          return await createWorker('eng+fra', 1, {
            langPath,
            cacheMethod: 'none',
          });
        } finally {
          for (const name of names) unlinkSync(join(langPath, name));
          rmdirSync(langPath);
        }
      })();
      try {
        for (const page of result.pages) {
          process.send?.({ page: page.num, total: result.total });
          if (!blank(page.text)) continue;
          const rendered = await parser.getScreenshot({
            partial: [page.num],
            desiredWidth: 1350,
            imageDataUrl: false,
          });
          page.text = (
            await worker.recognize(Buffer.from(rendered.pages[0].data))
          ).data.text;
        }
      } finally {
        await worker.terminate();
      }
    }
    const text = result.pages
      .map((page) => page.text)
      .join('\n')
      .replace(/\0/g, '')
      .trim();
    if (result.total > 25 || text.length > 100000)
      return { status: 'limit', text: '' };
    return {
      needsOcr: needsOcr && !ocr,
      status: /[\p{L}\p{N}]/u.test(text) ? 'ready' : 'empty',
      text,
    };
  } catch (error) {
    return {
      status:
        error instanceof Error && error.name === 'PasswordException'
          ? 'locked'
          : 'unreadable',
      text: '',
    };
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}
process.once('message', (bytes: { content: Buffer; ocr: boolean }) => {
  void read(bytes.content, bytes.ocr)
    .then((result) => process.send?.(result, () => process.disconnect()))
    .catch(() => process.exit(1));
});
