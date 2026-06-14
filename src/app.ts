import express from 'express';
import { loadConfig } from './config.js';
import { healthRouter } from './routes/health.js';
import { jobsRouter } from './routes/jobs.js';
import { requireCronAuth } from './middleware/cron-auth.js';
import { runLlmScrape } from './services/llm-scrape.js';
import { sendDeadJobPostingsDigest } from './services/notify-dead-jobs.js';

const app = express();

app.use(express.json());

app.use('/health', healthRouter);
app.use('/jobs', jobsRouter);

app.post('/scrape', requireCronAuth, async (_req, res) => {
  try {
    const config = loadConfig();
    const result = await runLlmScrape(config);
    res.status(result.status === 'error' ? 500 : 200).json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Scrape failed';
    res.status(500).json({ error: message });
  }
});

app.post('/dead-jobs-digest', requireCronAuth, async (_req, res) => {
  try {
    const config = loadConfig();
    const notifiedCount = await sendDeadJobPostingsDigest(config);
    res.json({ status: 'success', notifiedCount });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Dead jobs digest failed';
    res.status(500).json({ error: message });
  }
});

export default app;
