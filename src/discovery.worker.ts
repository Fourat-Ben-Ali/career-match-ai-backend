import { loadTunisia, publishTunisia } from './tunisia-sync';
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { mapPosting } from './greenhouse';
import { NotificationsService } from './notifications/notifications.service';
const endpoint =
  'https://boards-api.greenhouse.io/v1/boards/canonical/jobs?content=true';
@Injectable()
export class DiscoveryWorker implements OnModuleInit, OnModuleDestroy {
  constructor(
    private db: DataSource,
    private notices: NotificationsService,
  ) {}
  private timer?: NodeJS.Timeout;
  private running = false;
  private nextSchedule = 0;
  onModuleInit() {
    this.timer = setInterval(
      () =>
        void this.tick().catch(() =>
          console.error('Discovery worker could not update queue'),
        ),
      3500,
    );
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      if (Date.now() >= this.nextSchedule) {
        this.nextSchedule = Date.now() + 60000;
        await this.db
          .query(`INSERT INTO discovery_runs(user_id,sources,status,live,slot)
 SELECT s.user_id,s.sources,'queued',true,s.frequency||'-'||date_trunc(case when s.frequency='daily' then 'day' else 'week' end,now() AT TIME ZONE s.timezone)::date::text FROM discovery_sources s JOIN job_preferences p USING(user_id)
 WHERE s.scheduled AND s.sources && ARRAY['greenhouse','tunisia']::text[] AND s.frequency IN ('daily','weekly') AND p.data#>>'{discovery,enabled}'='true' AND p.data#>>'{discovery,frequency}'<>'never' AND jsonb_array_length(p.data->'jobTitles')>0 AND extract(hour from now() AT TIME ZONE s.timezone)>=8 ON CONFLICT DO NOTHING`);
      }
      await this.db.query(
        "UPDATE discovery_runs SET status=CASE WHEN attempts>=3 THEN 'failed' ELSE 'queued' END,failure='Interrupted run',finished_at=now() WHERE status='running' AND claimed_at<now()-interval '3 minutes'",
      );
      const [[run]] = await this.db.query(
        `UPDATE discovery_runs SET status='running',attempts=attempts+1,claimed_at=now(),finished_at=NULL WHERE id=(SELECT id FROM discovery_runs WHERE status='queued' AND (claimed_at IS NULL OR claimed_at<now()-interval '60 seconds') ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`,
      );
      if (!run) return;
      try {
        let jobs: ReturnType<typeof mapPosting>[] = [];
        const tn =
          run.live && run.sources.includes('tunisia')
            ? await loadTunisia()
            : null;
        if (run.live && !tn) {
          const response = await fetch(endpoint, {
            signal: AbortSignal.timeout(30000),
            redirect: 'error',
          });
          if (!response.ok) throw Error();
          const body = await response.json();
          if (
            !Array.isArray(body.jobs) ||
            !body.jobs.length ||
            body.meta?.total > body.jobs.length
          )
            throw Error();
          jobs = body.jobs.map(mapPosting);
        }
        await this.db.transaction(async (tx) => {
          const active = await tx.query(
            "SELECT id FROM discovery_runs WHERE id=$1 AND status='running' FOR UPDATE",
            [run.id],
          );
          if (!active.length) return;
          if (tn) await publishTunisia(tx, tn);
          else if (run.live) {
            await tx.query('SELECT pg_advisory_xact_lock(817311)');
            await tx.query(
              `UPDATE job_opportunities SET data=data||'{"active":false}'::jsonb WHERE data->>'source'='Greenhouse' AND NOT(id=ANY($1::text[]))`,
              [jobs.map((j) => j.id)],
            );
            await tx.query(
              `INSERT INTO job_opportunities(id,data,is_sample) SELECT value->>'id',value,false FROM jsonb_array_elements($1::jsonb) ON CONFLICT(id) DO UPDATE SET data=excluded.data,is_sample=false`,
              [JSON.stringify(jobs)],
            );
          }
          await tx.query(
            "UPDATE discovery_runs SET status='completed',finished_at=now(),result_count=$2,failure=$3 WHERE id=$1",
            [
              run.id,
              run.live
                ? tn
                  ? tn.jobs.length
                  : jobs.filter((j) => j.active).length
                : (
                    await tx.query(
                      "SELECT count(*)::int AS total FROM job_opportunities WHERE is_sample AND data->>'active' IS DISTINCT FROM 'false'",
                    )
                  )[0].total,
              tn?.failed.length
                ? 'Refresh incomplete. Kept previous listings for ' +
                  tn.failed.join(', ')
                : null,
            ],
          );
        });
        const [done] = await this.db.query(
          "SELECT id FROM discovery_runs WHERE id=$1 AND status='completed'",
          [run.id],
        );
        if (done)
          await this.notices.createIfEnabled(
            run.user_id,
            'discovery',
            'Discovery complete',
            run.live
              ? tn
                ? 'Tunisia listings refreshed.'
                : 'Canonical listings refreshed.'
              : 'Sample run completed.',
          );
      } catch {
        await this.db.query(
          "UPDATE discovery_runs SET status=CASE WHEN attempts<3 THEN 'queued' ELSE 'failed' END,finished_at=now(),failure='Provider unavailable. Last successful catalog retained.' WHERE id=$1 AND status='running'",
          [run.id],
        );
      }
    } finally {
      this.running = false;
    }
  }
}
