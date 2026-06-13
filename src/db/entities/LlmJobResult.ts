import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { LlmScrapeRun } from './LlmScrapeRun.js';

@Entity('llm_job_results')
export class LlmJobResult {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'run_id', type: 'int' })
  runId!: number;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text' })
  company!: string;

  @Column({ name: 'short_description', type: 'text' })
  shortDescription!: string;

  @Column({ type: 'text', unique: true })
  link!: string;

  @Column({ type: 'text' })
  industry!: string;

  @Column({ name: 'first_seen_at', type: 'timestamptz', default: () => 'now()' })
  firstSeenAt!: Date;

  @Column({ name: 'last_seen_at', type: 'timestamptz', default: () => 'now()' })
  lastSeenAt!: Date;

  @ManyToOne(() => LlmScrapeRun, (run) => run.jobResults)
  @JoinColumn({ name: 'run_id' })
  run!: LlmScrapeRun;
}
