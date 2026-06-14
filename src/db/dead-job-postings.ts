import { In } from 'typeorm';
import { getMountainTimeDayBounds } from '../cron-window.js';
import { getRepository } from './client.js';
import { DeadJobPosting } from './entities/index.js';

export interface UpsertDeadJobPostingInput {
  companyName: string;
  title: string;
  url: string;
  industry: string;
  searchedTitle: string;
  location?: string | null;
  shortDescription?: string | null;
  httpStatusCode: number;
  failureReason: string;
}

export async function upsertDeadJobPosting(
  input: UpsertDeadJobPostingInput,
): Promise<DeadJobPosting> {
  const repo = await getRepository(DeadJobPosting);
  const existing = await repo.findOne({ where: { url: input.url } });

  if (existing) {
    existing.companyName = input.companyName;
    existing.title = input.title;
    existing.industry = input.industry;
    existing.searchedTitle = input.searchedTitle;
    existing.location = input.location ?? existing.location;
    existing.shortDescription = input.shortDescription ?? existing.shortDescription;
    existing.httpStatusCode = input.httpStatusCode;
    existing.failureReason = input.failureReason;
    existing.lastSeenAt = new Date();
    return repo.save(existing);
  }

  return repo.save(
    repo.create({
      companyName: input.companyName,
      title: input.title,
      url: input.url,
      industry: input.industry,
      searchedTitle: input.searchedTitle,
      location: input.location ?? null,
      shortDescription: input.shortDescription ?? null,
      httpStatusCode: input.httpStatusCode,
      failureReason: input.failureReason,
    }),
  );
}

export async function findDeadJobPostingsForToday(): Promise<DeadJobPosting[]> {
  const repo = await getRepository(DeadJobPosting);
  const { start, end } = getMountainTimeDayBounds();

  return repo
    .createQueryBuilder('posting')
    .where('posting.firstSeenAt >= :start', { start })
    .andWhere('posting.firstSeenAt <= :end', { end })
    .andWhere('posting.notifiedAt IS NULL')
    .orderBy('posting.companyName', 'ASC')
    .addOrderBy('posting.title', 'ASC')
    .getMany();
}

export async function markDeadJobPostingsNotified(ids: number[]): Promise<void> {
  if (ids.length === 0) return;

  const repo = await getRepository(DeadJobPosting);
  await repo.update({ id: In(ids) }, { notifiedAt: new Date() });
}
