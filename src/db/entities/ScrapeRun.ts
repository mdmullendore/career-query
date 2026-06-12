import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('scrape_runs')
export class ScrapeRun {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'text' })
  industry!: string;

  @Column({ name: 'job_titles', type: 'text' })
  jobTitles!: string;

  @Column({ name: 'started_at', type: 'timestamptz', default: () => 'now()' })
  startedAt!: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  status!: string | null;

  @Column({ name: 'companies_found', type: 'int', default: 0 })
  companiesFound!: number;

  @Column({ name: 'new_jobs_count', type: 'int', default: 0 })
  newJobsCount!: number;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage!: string | null;
}
