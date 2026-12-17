import { MigrationInterface, QueryRunner } from 'typeorm';

export class CvTemplatesSettings1740000000004 implements MigrationInterface {
  name = 'CvTemplatesSettings1740000000004';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "cv_documents" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "file_name" character varying(255) NOT NULL,
        "content_type" character varying(100) NOT NULL,
        "file_size" integer NOT NULL,
        "content" bytea NOT NULL,
        "corrections" jsonb,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_cv_documents_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_cv_documents_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "latex_templates" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "name" character varying(80) NOT NULL,
        "source" text NOT NULL,
        "uploaded_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_latex_templates_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_latex_templates_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "user_settings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "language" character varying(10) NOT NULL DEFAULT 'en',
        "default_template_id" character varying(100) NOT NULL DEFAULT 'builtin-modern-minimal',
        "notifications" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "privacy" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_settings_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_user_settings_user_id" UNIQUE ("user_id"),
        CONSTRAINT "FK_user_settings_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "IDX_cv_documents_user_id" ON "cv_documents" ("user_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_latex_templates_user_id" ON "latex_templates" ("user_id")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "user_settings"');
    await queryRunner.query('DROP TABLE "latex_templates"');
    await queryRunner.query('DROP TABLE "cv_documents"');
  }
}
