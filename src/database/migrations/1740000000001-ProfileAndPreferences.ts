import { MigrationInterface, QueryRunner } from 'typeorm';

export class ProfileAndPreferences1740000000001 implements MigrationInterface {
  name = 'ProfileAndPreferences1740000000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "candidate_profiles" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "data" jsonb NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_candidate_profiles_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_candidate_profiles_user_id" UNIQUE ("user_id"),
        CONSTRAINT "FK_candidate_profiles_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "job_preferences" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "data" jsonb NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_job_preferences_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_job_preferences_user_id" UNIQUE ("user_id"),
        CONSTRAINT "FK_job_preferences_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "job_preferences"');
    await queryRunner.query('DROP TABLE "candidate_profiles"');
  }
}
