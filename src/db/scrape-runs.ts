import { getRepository } from './client.js';
import { ScrapeRun } from './entities/index.js';

export type ScrapeRunStatus = 'success' | 'error' | 'skipped';

export interface CreateScrapeRunInput {
  industry: string;
  jobTitles: string[];
}

export async function createScrapeRun(input: CreateScrapeRunInput): Promise<ScrapeRun> {
  const repo = await getRepository(ScrapeRun);
  return repo.save(
    repo.create({
      industry: input.industry,
      jobTitles: input.jobTitles.join(','),
    }),
  );
}

export interface CompleteScrapeRunInput {
  id: number;
  status: ScrapeRunStatus;
  companiesFound: number;
  newJobsCount: number;
  errorMessage?: string | null;
}

export async function completeScrapeRun(input: CompleteScrapeRunInput): Promise<ScrapeRun> {
  const repo = await getRepository(ScrapeRun);
  await repo.update(input.id, {
    completedAt: new Date(),
    status: input.status,
    companiesFound: input.companiesFound,
    newJobsCount: input.newJobsCount,
    errorMessage: input.errorMessage ?? null,
  });

  const run = await repo.findOneBy({ id: input.id });
  if (!run) {
    throw new Error(`Scrape run ${input.id} not found`);
  }

  return run;
}
