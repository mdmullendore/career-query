import { Router } from 'express';
import { loadConfig } from '../config.js';
import { listJobsWithCompanies } from '../db/job-postings.js';

export const jobsRouter = Router();

jobsRouter.get('/', async (req, res) => {
  try {
    const config = loadConfig();
    const jobTitleFilter = typeof req.query.jobTitle === 'string'
      ? req.query.jobTitle
      : undefined;

    if (jobTitleFilter && !config.jobTitles.includes(jobTitleFilter)) {
      res.status(400).json({
        error: `jobTitle must be one of: ${config.jobTitles.join(', ')}`,
      });
      return;
    }

    const results = await listJobsWithCompanies({
      industry: config.industry,
      searchedTitles: config.jobTitles,
      jobTitleFilter,
      locationFilter: config.location,
    });

    res.json({
      industry: config.industry,
      jobTitles: config.jobTitles,
      location: config.location,
      jobTitleFilter,
      companies: results.map(({ company, postings }) => ({
        id: company.id,
        name: company.name,
        domain: company.domain,
        careersUrl: company.careersUrl,
        lastScrapedAt: company.lastScrapedAt,
        postings: postings.map((posting) => ({
          id: posting.id,
          title: posting.title,
          url: posting.url,
          location: posting.location,
          searchedTitle: posting.searchedTitle,
          firstSeenAt: posting.firstSeenAt,
          lastSeenAt: posting.lastSeenAt,
          notifiedAt: posting.notifiedAt,
        })),
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load jobs';
    res.status(500).json({ error: message });
  }
});
