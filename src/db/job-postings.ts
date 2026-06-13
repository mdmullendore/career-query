import { In } from 'typeorm';
import { matchesLocationFilter } from '../matching/location-match.js';
import { getRepository } from './client.js';
import { Company, JobPosting } from './entities/index.js';
import type {
  CompanyWithPostings,
  UpsertJobPostingResult,
} from './types.js';

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'at',
  'for',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
]);

export function normalizeJobTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 0 && !STOP_WORDS.has(word))
    .join(' ');
}

export interface UpsertJobPostingInput {
  companyId: number;
  title: string;
  url: string;
  industry: string;
  searchedTitle: string;
  location?: string | null;
}

export async function upsertJobPosting(
  input: UpsertJobPostingInput,
): Promise<UpsertJobPostingResult> {
  const repo = await getRepository(JobPosting);
  const normalizedTitle = normalizeJobTitle(input.title);
  const existing = await repo.findOne({ where: { url: input.url } });

  if (existing) {
    existing.title = input.title;
    existing.normalizedTitle = normalizedTitle;
    existing.searchedTitle = input.searchedTitle;
    existing.location = input.location ?? existing.location;
    existing.lastSeenAt = new Date();
    const posting = await repo.save(existing);
    return { posting, isNew: false };
  }

  const posting = await repo.save(
    repo.create({
      companyId: input.companyId,
      title: input.title,
      normalizedTitle,
      url: input.url,
      industry: input.industry,
      searchedTitle: input.searchedTitle,
      location: input.location ?? null,
    }),
  );
  return { posting, isNew: true };
}

export interface ListJobsInput {
  industry: string;
  searchedTitles: string[];
  jobTitleFilter?: string;
  locationFilter?: string | null;
}

export async function listJobsWithCompanies(
  input: ListJobsInput,
): Promise<CompanyWithPostings[]> {
  const repo = await getRepository(Company);

  const postingJoinCondition = input.jobTitleFilter
    ? 'posting.industry = :industry AND posting.searchedTitle = :jobTitleFilter'
    : 'posting.industry = :industry';

  const postingJoinParams = input.jobTitleFilter
    ? { industry: input.industry, jobTitleFilter: input.jobTitleFilter }
    : { industry: input.industry };

  const companies = await repo
    .createQueryBuilder('company')
    .innerJoinAndSelect(
      'company.jobPostings',
      'posting',
      postingJoinCondition,
      postingJoinParams,
    )
    .where('company.industry = :industry', { industry: input.industry })
    .orderBy('company.name', 'ASC')
    .addOrderBy('posting.title', 'ASC')
    .getMany();

  return companies
    .map((company) => ({
      company,
      postings: input.locationFilter
        ? company.jobPostings.filter((posting) =>
            matchesLocationFilter(posting, input.locationFilter!),
          )
        : company.jobPostings,
    }))
    .filter(({ postings }) => postings.length > 0);
}

export async function findNotificationCandidates(
  cooldownDays: number,
): Promise<JobPosting[]> {
  const repo = await getRepository(JobPosting);

  return repo
    .createQueryBuilder('posting')
    .innerJoinAndSelect('posting.company', 'company')
    .where('posting.notifiedAt IS NULL')
    .andWhere((qb) => {
      const subQuery = qb
        .subQuery()
        .select('1')
        .from(JobPosting, 'prior')
        .where('prior.companyId = posting.companyId')
        .andWhere('prior.normalizedTitle = posting.normalizedTitle')
        .andWhere('prior.notifiedAt IS NOT NULL')
        .andWhere(`prior.notifiedAt > NOW() - (:cooldownDays * INTERVAL '1 day')`)
        .andWhere('prior.id <> posting.id')
        .getQuery();

      return `NOT EXISTS ${subQuery}`;
    })
    .setParameter('cooldownDays', cooldownDays)
    .orderBy('posting.searchedTitle', 'ASC')
    .addOrderBy('posting.title', 'ASC')
    .getMany();
}

export async function markJobPostingsNotified(jobPostingIds: number[]): Promise<void> {
  if (jobPostingIds.length === 0) return;

  const repo = await getRepository(JobPosting);
  await repo.update({ id: In(jobPostingIds) }, { notifiedAt: new Date() });
}

export async function suppressJobPostingsWithinCooldown(
  jobPostingIds: number[],
): Promise<void> {
  if (jobPostingIds.length === 0) return;

  const repo = await getRepository(JobPosting);
  const postings = await repo.findBy({ id: In(jobPostingIds) });

  for (const posting of postings) {
    const latestNotified = await repo
      .createQueryBuilder('prior')
      .where('prior.companyId = :companyId', { companyId: posting.companyId })
      .andWhere('prior.normalizedTitle = :normalizedTitle', {
        normalizedTitle: posting.normalizedTitle,
      })
      .andWhere('prior.notifiedAt IS NOT NULL')
      .andWhere('prior.id <> :id', { id: posting.id })
      .orderBy('prior.notifiedAt', 'DESC')
      .getOne();

    posting.notifiedAt = latestNotified?.notifiedAt ?? new Date();
    await repo.save(posting);
  }
}
