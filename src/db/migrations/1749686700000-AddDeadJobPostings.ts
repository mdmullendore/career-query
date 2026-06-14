import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDeadJobPostings1749686700000 implements MigrationInterface {
  name = 'AddDeadJobPostings1749686700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS dead_job_postings (
        id SERIAL PRIMARY KEY,
        company_name TEXT NOT NULL,
        title TEXT NOT NULL,
        url TEXT NOT NULL UNIQUE,
        industry TEXT NOT NULL,
        searched_title TEXT NOT NULL,
        location TEXT,
        short_description TEXT,
        http_status_code INT NOT NULL,
        failure_reason TEXT NOT NULL,
        first_seen_at TIMESTAMPTZ DEFAULT now(),
        last_seen_at TIMESTAMPTZ DEFAULT now()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS dead_job_postings');
  }
}
