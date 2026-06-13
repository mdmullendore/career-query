import { getRepository } from './client.js';
import { LlmJobResult } from './entities/index.js';

export interface LlmJobResultInput {
  title: string;
  company: string;
  shortDescription: string;
  link: string;
}

export interface UpsertLlmJobResultInput extends LlmJobResultInput {
  runId: number;
  industry: string;
}

export interface UpsertLlmJobResultOutput {
  result: LlmJobResult;
  isNew: boolean;
}

export async function upsertLlmJobResult(
  input: UpsertLlmJobResultInput,
): Promise<UpsertLlmJobResultOutput> {
  const repo = await getRepository(LlmJobResult);
  const existing = await repo.findOne({ where: { link: input.link } });

  if (existing) {
    existing.runId = input.runId;
    existing.title = input.title;
    existing.company = input.company;
    existing.shortDescription = input.shortDescription;
    existing.industry = input.industry;
    existing.lastSeenAt = new Date();
    const result = await repo.save(existing);
    return { result, isNew: false };
  }

  const result = await repo.save(
    repo.create({
      runId: input.runId,
      title: input.title,
      company: input.company,
      shortDescription: input.shortDescription,
      link: input.link,
      industry: input.industry,
    }),
  );
  return { result, isNew: true };
}
