import { loadEnvFile } from '../db/env.js';
import { buildDefaultLlmPrompt, loadConfig } from '../config.js';
import { runLlmScrape } from '../services/llm-scrape.js';

async function main(): Promise<void> {
  loadEnvFile();
  const config = loadConfig();
  const prompt = config.geminiPrompt ?? buildDefaultLlmPrompt(config);

  console.log(`Starting llm-scrape (Gemini) with prompt:\n${prompt}\n`);

  const result = await runLlmScrape(config);

  console.log(JSON.stringify(result, null, 2));
  process.exit(result.status === 'error' ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
