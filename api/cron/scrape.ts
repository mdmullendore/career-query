import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isWithinScrapeWindow, SCRAPE_WINDOW_LABEL } from '../../src/cron-window.js';
import { loadConfig } from '../../src/config.js';
import { runLlmScrape } from '../../src/services/llm-scrape.js';

function authorize(req: VercelRequest, cronSecret: string): boolean {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length)
    : undefined;
  return token === cronSecret;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Configuration error';
    res.status(500).json({ error: message });
    return;
  }

  if (!authorize(req, config.cronSecret)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  if (!isWithinScrapeWindow()) {
    res.status(200).json({
      status: 'skipped',
      reason: `Outside scheduled scrape window (${SCRAPE_WINDOW_LABEL})`,
    });
    return;
  }

  try {
    const result = await runLlmScrape(config);
    res.status(result.status === 'error' ? 500 : 200).json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'LLM scrape failed';
    res.status(500).json({ error: message });
  }
}
