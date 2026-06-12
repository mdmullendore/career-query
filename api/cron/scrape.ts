import type { VercelRequest, VercelResponse } from '@vercel/node';
import { DateTime } from 'luxon';
import { loadConfig } from '../../src/config.js';

const ALLOWED_HOURS_MT = new Set([7, 9, 11, 13, 15, 17, 19]);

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
    res.status(200).json({ status: 'skipped', reason: 'Outside 7am–7pm MT scrape window' });
    return;
  }

  res.status(501).json({ error: 'Scrape orchestrator not yet implemented' });
}
