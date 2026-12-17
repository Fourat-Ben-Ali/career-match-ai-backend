import { MigrationInterface, QueryRunner } from 'typeorm';
export class Integration1740000000008 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE discovery_sources ADD timezone text NOT NULL DEFAULT 'UTC', ADD scheduled boolean NOT NULL DEFAULT false;
ALTER TABLE discovery_runs ADD finished_at timestamptz, ADD result_count integer, ADD failure text, ADD slot text, ADD claimed_at timestamptz, ADD attempts integer NOT NULL DEFAULT 0, ADD live boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX scheduled_slot ON discovery_runs(user_id,slot) WHERE slot IS NOT NULL;
CREATE TABLE resume_versions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 job_id varchar(120) NOT NULL REFERENCES job_opportunities(id), job jsonb NOT NULL, profile jsonb NOT NULL, template jsonb NOT NULL, draft jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), approved_at timestamptz, pdf bytea);
CREATE INDEX resume_owner ON resume_versions(user_id,created_at DESC);
CREATE TABLE application_receipts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, job_id varchar(120) REFERENCES job_opportunities(id), request_key uuid NOT NULL, status text NOT NULL, receipt text, created_at timestamptz DEFAULT now(), UNIQUE(user_id,request_key));
CREATE TABLE cv_ocr(
 cv_id uuid PRIMARY KEY REFERENCES cv_documents(id) ON DELETE CASCADE, state text NOT NULL, page integer DEFAULT 0,total integer DEFAULT 0, started_at timestamptz DEFAULT now(), run_id uuid NOT NULL DEFAULT gen_random_uuid());`);
  }
  async down(q: QueryRunner) {
    await q.query(`DROP TABLE cv_ocr, application_receipts,resume_versions;
DROP INDEX scheduled_slot;
ALTER TABLE discovery_runs DROP COLUMN finished_at,DROP COLUMN result_count,DROP COLUMN failure,DROP COLUMN slot,DROP COLUMN claimed_at,DROP COLUMN attempts,DROP COLUMN live;
ALTER TABLE discovery_sources DROP COLUMN timezone,DROP COLUMN scheduled;`);
  }
}
