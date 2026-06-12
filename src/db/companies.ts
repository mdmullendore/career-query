import { getRepository } from './client.js';
import { Company } from './entities/index.js';

export interface UpsertCompanyInput {
  name: string;
  careersUrl: string;
  domain: string;
  industry: string;
}

export async function upsertCompany(input: UpsertCompanyInput): Promise<Company> {
  const repo = await getRepository(Company);
  const existing = await repo.findOne({ where: { careersUrl: input.careersUrl } });

  if (existing) {
    existing.name = input.name;
    existing.domain = input.domain;
    return repo.save(existing);
  }

  return repo.save(
    repo.create({
      name: input.name,
      careersUrl: input.careersUrl,
      domain: input.domain,
      industry: input.industry,
    }),
  );
}

export async function touchCompanyScraped(companyId: number): Promise<void> {
  const repo = await getRepository(Company);
  await repo.update(companyId, { lastScrapedAt: new Date() });
}
