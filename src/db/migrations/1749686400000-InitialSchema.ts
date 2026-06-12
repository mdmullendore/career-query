import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1749686400000 implements MigrationInterface {
  name = 'InitialSchema1749686400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS companies (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        careers_url TEXT NOT NULL UNIQUE,
        domain TEXT NOT NULL,
        industry TEXT NOT NULL,
        discovered_at TIMESTAMPTZ DEFAULT now(),
        last_scraped_at TIMESTAMPTZ
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS job_postings (
        id SERIAL PRIMARY KEY,
        company_id INT REFERENCES companies(id),
        title TEXT NOT NULL,
        normalized_title TEXT NOT NULL,
        url TEXT NOT NULL UNIQUE,
        industry TEXT NOT NULL,
        searched_title TEXT NOT NULL,
        first_seen_at TIMESTAMPTZ DEFAULT now(),
        last_seen_at TIMESTAMPTZ DEFAULT now(),
        notified_at TIMESTAMPTZ
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_job_postings_notify_dedup
        ON job_postings (company_id, normalized_title, notified_at)
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS scrape_runs (
        id SERIAL PRIMARY KEY,
        industry TEXT NOT NULL,
        job_titles TEXT NOT NULL,
        started_at TIMESTAMPTZ DEFAULT now(),
        completed_at TIMESTAMPTZ,
        status TEXT,
        companies_found INT DEFAULT 0,
        new_jobs_count INT DEFAULT 0,
        error_message TEXT
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS scrape_runs');
    await queryRunner.query('DROP INDEX IF EXISTS idx_job_postings_notify_dedup');
    await queryRunner.query('DROP TABLE IF EXISTS job_postings');
    await queryRunner.query('DROP TABLE IF EXISTS companies');
  }
}
