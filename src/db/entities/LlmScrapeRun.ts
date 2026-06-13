import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { LlmJobResult } from './LlmJobResult.js';

@Entity('llm_scrape_runs')
export class LlmScrapeRun {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'text' })
  industry!: string;

  @Column({ name: 'job_titles', type: 'text' })
  jobTitles!: string;

  @Column({ type: 'text', nullable: true })
  location!: string | null;

  @Column({ type: 'text' })
  prompt!: string;

  @Column({ name: 'started_at', type: 'timestamptz', default: () => 'now()' })
  startedAt!: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  status!: string | null;

  @Column({ name: 'jobs_found', type: 'int', default: 0 })
  jobsFound!: number;

  @Column({ name: 'new_jobs_count', type: 'int', default: 0 })
  newJobsCount!: number;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage!: string | null;

  @OneToMany(() => LlmJobResult, (result) => result.run)
  jobResults!: LlmJobResult[];
}
