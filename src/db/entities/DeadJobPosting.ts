import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('dead_job_postings')
export class DeadJobPosting {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'company_name', type: 'text' })
  companyName!: string;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text', unique: true })
  url!: string;

  @Column({ type: 'text' })
  industry!: string;

  @Column({ name: 'searched_title', type: 'text' })
  searchedTitle!: string;

  @Column({ type: 'text', nullable: true })
  location!: string | null;

  @Column({ name: 'short_description', type: 'text', nullable: true })
  shortDescription!: string | null;

  @Column({ name: 'http_status_code', type: 'int' })
  httpStatusCode!: number;

  @Column({ name: 'failure_reason', type: 'text' })
  failureReason!: string;

  @Column({ name: 'first_seen_at', type: 'timestamptz', default: () => 'now()' })
  firstSeenAt!: Date;

  @Column({ name: 'last_seen_at', type: 'timestamptz', default: () => 'now()' })
  lastSeenAt!: Date;

  @Column({ name: 'notified_at', type: 'timestamptz', nullable: true })
  notifiedAt!: Date | null;
}
