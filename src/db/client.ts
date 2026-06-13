import 'reflect-metadata';
import {
  DataSource,
  type EntityTarget,
  type ObjectLiteral,
  type Repository,
} from 'typeorm';
import { Company, JobPosting, LlmJobResult, LlmScrapeRun, ScrapeRun } from './entities/index.js';
import { validateDatabaseUrl } from './env.js';
import { InitialSchema1749686400000 } from './migrations/1749686400000-InitialSchema.js';
import { AddJobPostingLocation1749686500000 } from './migrations/1749686500000-AddJobPostingLocation.js';
import { AddLlmScrapeTables1749686600000 } from './migrations/1749686600000-AddLlmScrapeTables.js';

let dataSource: DataSource | null = null;

function createDataSource(databaseUrl?: string): DataSource {
  const url = databaseUrl ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error('Missing DATABASE_URL');
  }

  validateDatabaseUrl(url);

  return new DataSource({
    type: 'postgres',
    url,
    entities: [Company, JobPosting, ScrapeRun, LlmScrapeRun, LlmJobResult],
    migrations: [
      InitialSchema1749686400000,
      AddJobPostingLocation1749686500000,
      AddLlmScrapeTables1749686600000,
    ],
    synchronize: false,
  });
}

export async function getDataSource(databaseUrl?: string): Promise<DataSource> {
  if (!dataSource) {
    dataSource = createDataSource(databaseUrl);
  }

  if (!dataSource.isInitialized) {
    await dataSource.initialize();
  }

  return dataSource;
}

export async function getRepository<Entity extends ObjectLiteral>(
  entity: EntityTarget<Entity>,
): Promise<Repository<Entity>> {
  const ds = await getDataSource();
  return ds.getRepository(entity);
}

export async function resetDataSource(): Promise<void> {
  if (dataSource?.isInitialized) {
    await dataSource.destroy();
  }
  dataSource = null;
}
