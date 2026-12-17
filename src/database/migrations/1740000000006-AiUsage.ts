import { MigrationInterface, QueryRunner } from 'typeorm';
export class AiUsage1740000000006 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE ai_usage (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 day date NOT NULL, requests integer NOT NULL CHECK(requests>0),
 PRIMARY KEY(user_id,day))`);
  }
  async down(q: QueryRunner) {
    await q.query('DROP TABLE ai_usage');
  }
}
