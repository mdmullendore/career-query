import { Router } from 'express';
import { loadConfig } from '../config.js';

export const jobsRouter = Router();

jobsRouter.get('/', (_req, res) => {
  const config = loadConfig();
  const jobTitleFilter = typeof _req.query.jobTitle === 'string'
    ? _req.query.jobTitle
    : undefined;

  res.json({
    industry: config.industry,
    jobTitles: config.jobTitles,
    jobTitleFilter,
    companies: [],
    message: 'Job storage not yet implemented',
  });
});
