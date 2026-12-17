import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { extractPdf } from './extract-pdf';
import { suggestions } from './cv-facts';
@Injectable()
export class OcrService {
  constructor(private db: DataSource) {}
  private work = new Map<string, { owner: string; cancel: AbortController }>();
  async status(owner: string, id: string) {
    const [r] = await this.db.query(
      'SELECT o.state,o.page,o.total FROM cv_documents c LEFT JOIN cv_ocr o ON c.id=o.cv_id WHERE c.user_id=$1 AND c.id=$2',
      [owner, id],
    );
    if (!r) throw new NotFoundException();
    if (r.state === 'running' && !this.work.has(id)) r.state = 'interrupted';
    return r;
  }
  async cancel(owner: string, id: string) {
    const current = this.work.get(id);
    if (current?.owner === owner) current.cancel.abort();
    return this.status(owner, id);
  }
  async start(owner: string, id: string) {
    if (this.work.size)
      throw new ServiceUnavailableException('OCR is busy. Retry shortly.');
    const cancel = new AbortController();
    this.work.set(id, { owner, cancel });
    try {
      const [file] = await this.db.query(
        'SELECT content FROM cv_documents WHERE id=$1 AND user_id=$2',
        [id, owner],
      );
      if (!file) throw new NotFoundException();
      await this.db.query(
        "INSERT INTO cv_ocr(cv_id,state) VALUES($1,'running') ON CONFLICT(cv_id) DO UPDATE SET state='running',page=0,total=0,run_id=gen_random_uuid(),started_at=now()",
        [id],
      );
      const result = await extractPdf(file.content, {
        signal: cancel.signal,
        progress: (page, total) => {
          void this.db
            .query(
              "UPDATE cv_ocr SET page=$2,total=$3 WHERE cv_id=$1 and state='running'",
              [id, page, total],
            )
            .catch(() => cancel.abort());
        },
      });
      const state = cancel.signal.aborted
        ? 'cancelled'
        : result.status === 'ready'
          ? 'completed'
          : 'failed';
      await this.db.transaction(async (tx) => {
        await tx.query('UPDATE cv_ocr SET state=$2 WHERE cv_id=$1', [
          id,
          state,
        ]);
        if (state === 'completed')
          await tx.query(
            'UPDATE cv_documents SET extraction=$3 WHERE id=$1 AND user_id=$2',
            [id, owner, result],
          );
      });
      return {
        state,
        result:
          state === 'completed'
            ? { ...result, facts: suggestions(result.text) }
            : null,
      };
    } finally {
      this.work.delete(id);
    }
  }
}
