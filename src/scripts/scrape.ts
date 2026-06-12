import { loadEnvFile } from '../db/env.js';
import { loadConfig } from '../config.js';
import { runScrape } from '../services/scrape.js';

async function main(): Promise<void> {
  process.env.DISCOVERY_METHOD ??= 'serpapi';
  loadEnvFile();
  const config = loadConfig();
  console.log(
    `Starting scrape (${config.discoveryMethod}) for industry="${config.industry}" titles=[${config.jobTitles.join(', ')}]`,
  );

  const result = await runScrape(config);

  console.log(JSON.stringify(result, null, 2));
  process.exit(result.status === 'error' ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
