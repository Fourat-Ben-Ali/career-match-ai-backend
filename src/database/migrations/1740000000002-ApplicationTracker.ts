import { MigrationInterface, QueryRunner } from 'typeorm';

export class ApplicationTracker1740000000002 implements MigrationInterface {
  name = 'ApplicationTracker1740000000002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "tracked_applications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "application_date" date NOT NULL,
        "company" character varying(160) NOT NULL,
        "cv_version" character varying(120) NOT NULL,
        "job_title" character varying(160) NOT NULL,
        "notes" text NOT NULL DEFAULT '',
        "status" character varying(20) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tracked_applications_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tracked_applications_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "application_status_history" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "application_id" uuid NOT NULL,
        "from_status" character varying(20),
        "to_status" character varying(20) NOT NULL,
        "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_application_status_history_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_application_status_history_application"
          FOREIGN KEY ("application_id") REFERENCES "tracked_applications"("id")
          ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "IDX_tracked_applications_user_updated" ON "tracked_applications" ("user_id", "updated_at")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_application_history_application" ON "application_status_history" ("application_id")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "application_status_history"');
    await queryRunner.query('DROP TABLE "tracked_applications"');
  }
}
