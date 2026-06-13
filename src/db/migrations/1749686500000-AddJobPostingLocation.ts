import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddJobPostingLocation1749686500000 implements MigrationInterface {
  name = 'AddJobPostingLocation1749686500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE job_postings
      ADD COLUMN IF NOT EXISTS location TEXT
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE job_postings
      DROP COLUMN IF EXISTS location
    `);
  }
}
