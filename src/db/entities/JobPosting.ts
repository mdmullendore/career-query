import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Company } from './Company.js';

@Entity('job_postings')
@Index('idx_job_postings_notify_dedup', ['companyId', 'normalizedTitle', 'notifiedAt'])
export class JobPosting {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'company_id', type: 'int' })
  companyId!: number;

  @Column({ type: 'text' })
  title!: string;

  @Column({ name: 'normalized_title', type: 'text' })
  normalizedTitle!: string;

  @Column({ type: 'text', unique: true })
  url!: string;

  @Column({ type: 'text' })
  industry!: string;

  @Column({ name: 'searched_title', type: 'text' })
  searchedTitle!: string;

  @Column({ type: 'text', nullable: true })
  location!: string | null;

  @Column({ name: 'first_seen_at', type: 'timestamptz', default: () => 'now()' })
  firstSeenAt!: Date;

  @Column({ name: 'last_seen_at', type: 'timestamptz', default: () => 'now()' })
  lastSeenAt!: Date;

  @Column({ name: 'notified_at', type: 'timestamptz', nullable: true })
  notifiedAt!: Date | null;

  @ManyToOne(() => Company, (company) => company.jobPostings)
  @JoinColumn({ name: 'company_id' })
  company!: Company;
}
