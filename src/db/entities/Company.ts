import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { JobPosting } from './JobPosting.js';

@Entity('companies')
export class Company {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'text' })
  name!: string;

  @Column({ name: 'careers_url', type: 'text', unique: true })
  careersUrl!: string;

  @Column({ type: 'text' })
  domain!: string;

  @Column({ type: 'text' })
  industry!: string;

  @Column({ name: 'discovered_at', type: 'timestamptz', default: () => 'now()' })
  discoveredAt!: Date;

  @Column({ name: 'last_scraped_at', type: 'timestamptz', nullable: true })
  lastScrapedAt!: Date | null;

  @OneToMany(() => JobPosting, (posting) => posting.company)
  jobPostings!: JobPosting[];
}
