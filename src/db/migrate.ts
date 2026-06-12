import 'reflect-metadata';
import { getDataSource, resetDataSource } from './client.js';
import { loadEnvFile } from './env.js';

async function migrate(): Promise<void> {
  loadEnvFile();

  const dataSource = await getDataSource();
  const migrations = await dataSource.runMigrations();

  console.log(`Applied ${migrations.length} migration(s).`);
  await resetDataSource();
}

migrate().catch(async (error) => {
  console.error('Migration failed:', error);
  await resetDataSource();
  process.exit(1);
});
