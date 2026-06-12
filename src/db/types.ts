import type { Company, JobPosting, ScrapeRun } from './entities/index.js';

export type { Company, JobPosting, ScrapeRun };

export interface CompanyWithPostings {
  company: Company;
  postings: JobPosting[];
}

export interface UpsertJobPostingResult {
  posting: JobPosting;
  isNew: boolean;
}
