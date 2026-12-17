import type { EntityManager } from 'typeorm';
import { boards, fetchBoard } from './smart';
export async function loadTunisia() {
  const results = await Promise.allSettled(boards.map(fetchBoard));
  const jobs = results.flatMap((r) =>
    r.status === 'fulfilled' ? r.value : [],
  );
  const failed = boards.filter((_, i) => results[i].status === 'rejected');
  if (!jobs.length) throw Error('No board available');
  return { jobs, failed };
}
// Retire listings only for boards that returned a complete, validated feed.
export async function publishTunisia(
  tx: EntityManager,
  { jobs, failed }: Awaited<ReturnType<typeof loadTunisia>>,
) {
  await tx.query('SELECT pg_advisory_xact_lock(817312)');
  await tx.query(
    `UPDATE job_opportunities SET data=data||'{"active":false}'::jsonb WHERE data->>'source'='SmartRecruiters' AND data->>'board'=ANY($1::text[]) AND NOT(id=ANY($2::text[]))`,
    [boards.filter((b) => !failed.includes(b)), jobs.map((j) => j.id)],
  );
  await tx.query(
    `INSERT INTO job_opportunities(id,data,is_sample) SELECT value->>'id',value,false FROM jsonb_array_elements($1::jsonb) ON CONFLICT(id) DO UPDATE SET data=excluded.data,is_sample=false`,
    [JSON.stringify(jobs)],
  );
}
