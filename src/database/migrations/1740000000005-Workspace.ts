import { MigrationInterface, QueryRunner } from 'typeorm';
export class Workspace1740000000005 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
 ALTER TABLE users ADD version integer NOT NULL DEFAULT 0;
 CREATE TABLE notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, category varchar(20) NOT NULL,title varchar(160) NOT NULL,message text NOT NULL,read_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
 CREATE INDEX notification_owner ON notifications(user_id,created_at DESC);
 CREATE TABLE discovery_sources(user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,sources text[] NOT NULL,frequency text NOT NULL);
 CREATE TABLE discovery_runs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,sources text[] NOT NULL,status text NOT NULL,created_at timestamptz DEFAULT now());
 CREATE TABLE simulated_applications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,opportunity_id varchar(120) NOT NULL REFERENCES job_opportunities,created_at timestamptz DEFAULT now(),UNIQUE(user_id,opportunity_id));
 `);
  }
  async down(q: QueryRunner) {
    await q.query(
      'DROP TABLE simulated_applications,discovery_runs,discovery_sources,notifications; ALTER TABLE users DROP COLUMN version',
    );
  }
}
