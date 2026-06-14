import 'reflect-metadata';
import {
  DataSource,
  type EntityTarget,
  type ObjectLiteral,
  type Repository,
} from 'typeorm';
import { Company } from './entities/Company.js';
import { DeadJobPosting } from './entities/DeadJobPosting.js';
import { JobPosting } from './entities/JobPosting.js';
import { ScrapeRun } from './entities/ScrapeRun.js';
import { validateDatabaseUrl } from './env.js';
import { InitialSchema1749686400000 } from './migrations/1749686400000-InitialSchema.js';
import { AddJobPostingLocation1749686500000 } from './migrations/1749686500000-AddJobPostingLocation.js';
import { AddDeadJobPostings1749686700000 } from './migrations/1749686700000-AddDeadJobPostings.js';
import { AddDeadJobPostingNotifiedAt1749686800000 } from './migrations/1749686800000-AddDeadJobPostingNotifiedAt.js';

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
    entities: [Company, DeadJobPosting, JobPosting, ScrapeRun],
    migrations: [
      InitialSchema1749686400000,
      AddJobPostingLocation1749686500000,
      AddDeadJobPostings1749686700000,
      AddDeadJobPostingNotifiedAt1749686800000,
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
