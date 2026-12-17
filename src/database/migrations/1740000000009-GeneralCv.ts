import type { MigrationInterface, QueryRunner } from 'typeorm';
export class GeneralCv1740000000009 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      'ALTER TABLE resume_versions ALTER COLUMN job_id DROP NOT NULL',
    );
  }
  async down(q: QueryRunner) {
    await q.query(
      'ALTER TABLE resume_versions ALTER COLUMN job_id SET NOT NULL',
    );
  }
}
