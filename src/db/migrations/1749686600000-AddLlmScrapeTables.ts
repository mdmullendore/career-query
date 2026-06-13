import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLlmScrapeTables1749686600000 implements MigrationInterface {
  name = 'AddLlmScrapeTables1749686600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS llm_scrape_runs (
        id SERIAL PRIMARY KEY,
        industry TEXT NOT NULL,
        job_titles TEXT NOT NULL,
        location TEXT,
        prompt TEXT NOT NULL,
        started_at TIMESTAMPTZ DEFAULT now(),
        completed_at TIMESTAMPTZ,
        status TEXT,
        jobs_found INT DEFAULT 0,
        new_jobs_count INT DEFAULT 0,
        error_message TEXT
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS llm_job_results (
        id SERIAL PRIMARY KEY,
        run_id INT REFERENCES llm_scrape_runs(id),
        title TEXT NOT NULL,
        company TEXT NOT NULL,
        short_description TEXT NOT NULL,
        link TEXT NOT NULL UNIQUE,
        industry TEXT NOT NULL,
        first_seen_at TIMESTAMPTZ DEFAULT now(),
        last_seen_at TIMESTAMPTZ DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_llm_job_results_link ON llm_job_results (link)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS idx_llm_job_results_link');
    await queryRunner.query('DROP TABLE IF EXISTS llm_job_results');
    await queryRunner.query('DROP TABLE IF EXISTS llm_scrape_runs');
  }
}
