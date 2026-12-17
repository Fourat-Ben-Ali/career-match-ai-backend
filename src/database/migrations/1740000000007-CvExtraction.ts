import { MigrationInterface, QueryRunner } from 'typeorm';
export class CvExtraction1740000000007 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query('ALTER TABLE cv_documents ADD extraction jsonb');
  }
  async down(q: QueryRunner) {
    await q.query('ALTER TABLE cv_documents DROP COLUMN extraction');
  }
}
