import { MigrationInterface, QueryRunner } from 'typeorm';

export class Opportunities1740000000003 implements MigrationInterface {
  name = 'Opportunities1740000000003';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "job_opportunities" (
        "id" character varying(120) NOT NULL,
        "data" jsonb NOT NULL,
        "is_sample" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_job_opportunities_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "opportunity_bookmarks" (
        "user_id" uuid NOT NULL,
        "opportunity_id" character varying(120) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_opportunity_bookmarks" PRIMARY KEY ("user_id", "opportunity_id"),
        CONSTRAINT "FK_opportunity_bookmarks_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_opportunity_bookmarks_opportunity" FOREIGN KEY ("opportunity_id")
          REFERENCES "job_opportunities"("id") ON DELETE CASCADE
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "opportunity_bookmarks"');
    await queryRunner.query('DROP TABLE "job_opportunities"');
  }
}
