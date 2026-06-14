import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDeadJobPostingNotifiedAt1749686800000 implements MigrationInterface {
  name = 'AddDeadJobPostingNotifiedAt1749686800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE dead_job_postings
      ADD COLUMN IF NOT EXISTS notified_at TIMESTAMPTZ
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE dead_job_postings
      DROP COLUMN IF EXISTS notified_at
    `);
  }
}
