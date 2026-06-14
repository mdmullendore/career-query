import type { VercelRequest, VercelResponse } from '@vercel/node';
import { DEAD_JOBS_DIGEST_LABEL, isDeadJobsDigestWindow } from '../../src/cron-window.js';
import { loadConfig } from '../../src/config.js';
import { sendDeadJobPostingsDigest } from '../../src/services/notify-dead-jobs.js';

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

  if (!isDeadJobsDigestWindow()) {
    res.status(200).json({
      status: 'skipped',
      reason: `Outside scheduled dead jobs digest window (${DEAD_JOBS_DIGEST_LABEL})`,
    });
    return;
  }

  try {
    const notifiedCount = await sendDeadJobPostingsDigest(config);
    res.status(200).json({
      status: 'success',
      notifiedCount,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Dead jobs digest failed';
    res.status(500).json({ error: message });
  }
}
