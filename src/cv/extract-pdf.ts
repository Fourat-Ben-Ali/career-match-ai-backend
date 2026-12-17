import { fork } from 'node:child_process';
import { join } from 'node:path';
import type { Extraction } from './cv-facts';
// Keep native PDF decoding and the heap limit separate from the API process.
export function extractPdf(
  content: Buffer,
  ocr?: {
    signal: AbortSignal;
    progress: (page: number, total: number) => void;
  },
): Promise<Extraction> {
  return new Promise((resolve) => {
    const dev = __filename.endsWith('.ts');
    const worker = fork(
      join(__dirname, dev ? 'pdf.worker.ts' : 'pdf.worker.js'),
      [],
      {
        serialization: 'advanced',
        silent: true,
        windowsHide: true,
        env: {
          SystemRoot: process.env.SystemRoot,
          PATH: process.env.PATH,
          TEMP: process.env.TEMP,
        },
        execArgv: [
          '--max-old-space-size=256',
          ...(dev ? ['-r', 'ts-node/register/transpile-only'] : []),
        ],
      },
    );
    worker.stdout?.resume();
    worker.stderr?.resume();
    const fail = () => finish({ status: 'unreadable', text: '' });
    const timer = setTimeout(
      () => {
        worker.kill();
        fail();
      },
      ocr ? 180000 : 20000,
    );
    function finish(result: Extraction) {
      clearTimeout(timer);
      resolve(result);
    }
    worker.on('message', (r: Extraction | { page: number; total: number }) => {
      if ('page' in r) ocr?.progress(r.page, r.total);
      else finish(r);
    });
    if (ocr) {
      if (ocr.signal.aborted) {
        worker.kill();
        fail();
        return;
      }
      ocr.signal.addEventListener(
        'abort',
        () => {
          worker.kill();
          fail();
        },
        { once: true },
      );
    }
    worker.once('error', fail);
    worker.once('exit', fail);
    worker.send({ content, ocr: !!ocr }, (error) => {
      if (error) fail();
    });
  });
}
