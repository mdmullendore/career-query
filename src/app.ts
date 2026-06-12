import express from 'express';
import { healthRouter } from './routes/health.js';
import { jobsRouter } from './routes/jobs.js';
import { requireCronAuth } from './middleware/cron-auth.js';

const app = express();

app.use(express.json());

app.use('/health', healthRouter);
app.use('/jobs', jobsRouter);

app.post('/scrape', requireCronAuth, (_req, res) => {
  res.status(501).json({ error: 'Scrape orchestrator not yet implemented' });
});

export default app;
