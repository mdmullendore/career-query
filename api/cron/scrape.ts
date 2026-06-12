import type { VercelRequest, VercelResponse } from '@vercel/node';
import { DateTime } from 'luxon';
import { loadConfig } from '../../src/config.js';
import { runScrape } from '../../src/services/scrape.js';

const ALLOWED_HOURS_MT = new Set([6, 10, 14, 18]);

function isWithinScrapeWindow(): boolean {
  const hour = DateTime.now().setZone('America/Denver').hour;
  return ALLOWED_HOURS_MT.has(hour);
}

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
    res.status(200).json({ status: 'skipped', reason: 'Outside scheduled scrape window (6am, 10am, 2pm, 6pm MT)' });
    return;
  }

  try {
    const result = await runScrape(config);
    res.status(result.status === 'error' ? 500 : 200).json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Scrape failed';
    res.status(500).json({ error: message });
  }
}
