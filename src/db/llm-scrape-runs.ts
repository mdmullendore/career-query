import { getRepository } from './client.js';
import { LlmScrapeRun } from './entities/index.js';

export type LlmScrapeRunStatus = 'success' | 'error';

export interface CreateLlmScrapeRunInput {
  industry: string;
  jobTitles: string[];
  location: string | null;
  prompt: string;
}

export async function createLlmScrapeRun(input: CreateLlmScrapeRunInput): Promise<LlmScrapeRun> {
  const repo = await getRepository(LlmScrapeRun);
  return repo.save(
    repo.create({
      industry: input.industry,
      jobTitles: input.jobTitles.join(','),
      location: input.location,
      prompt: input.prompt,
    }),
  );
}

export interface CompleteLlmScrapeRunInput {
  id: number;
  status: LlmScrapeRunStatus;
  jobsFound: number;
  newJobsCount: number;
  errorMessage?: string | null;
}

export async function completeLlmScrapeRun(input: CompleteLlmScrapeRunInput): Promise<LlmScrapeRun> {
  const repo = await getRepository(LlmScrapeRun);
  await repo.update(input.id, {
    completedAt: new Date(),
    status: input.status,
    jobsFound: input.jobsFound,
    newJobsCount: input.newJobsCount,
    errorMessage: input.errorMessage ?? null,
  });

  const run = await repo.findOneBy({ id: input.id });
  if (!run) {
    throw new Error(`LLM scrape run ${input.id} not found`);
  }

  return run;
}
