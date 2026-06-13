import type { AppConfig } from '../config.js';
import { upsertCompany, touchCompanyScraped } from '../db/companies.js';
import { upsertJobPosting } from '../db/job-postings.js';
import { createScrapeRun, completeScrapeRun } from '../db/scrape-runs.js';
import {
  createBrowserContext,
  discoverCompaniesViaBrowser,
  discoverCompaniesViaSerpApi,
  filterPostingsByTitles,
  filterPostingsByLocation,
  scrapeCareersPage,
  withBrowser,
} from '../scrapers/index.js';
import type { DiscoveredCompany } from '../scrapers/types.js';
import { sendNotifications } from './notify.js';

export interface ScrapeResult {
  runId: number;
  status: 'success' | 'error';
  discoveryMethod: AppConfig['discoveryMethod'];
  companiesFound: number;
  newJobsCount: number;
  notifiedCount: number;
  errors: string[];
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function discoverCompanies(config: AppConfig): Promise<DiscoveredCompany[]> {
  if (config.discoveryMethod === 'serpapi') {
    if (!config.serpApiKey) {
      throw new Error('SERPAPI_API_KEY is required for SerpAPI discovery');
    }

    console.log('Discovering companies via SerpAPI (United States)');
    return discoverCompaniesViaSerpApi(
      config.serpApiKey,
      config.industry,
      config.jobTitles,
      config.maxCompaniesPerRun,
    );
  }

  console.log('Discovering companies via browser search (Brave/DuckDuckGo)');
  return withBrowser(async (browser) => {
    const context = await createBrowserContext(browser);
    const page = await context.newPage();

    try {
      return await discoverCompaniesViaBrowser(
        page,
        config.industry,
        config.jobTitles,
        config.maxCompaniesPerRun,
      );
    } finally {
      await context.close();
    }
  });
}

async function scrapeDiscoveredCompanies(
  config: AppConfig,
  companies: DiscoveredCompany[],
  errors: string[],
): Promise<number> {
  let newJobsCount = 0;

  await withBrowser(async (browser) => {
    const context = await createBrowserContext(browser);
    const page = await context.newPage();

    try {
      for (const company of companies) {
        try {
          const postings = await scrapeCareersPage(page, company.careersUrl);
          let matched = filterPostingsByTitles(postings, config.jobTitles);
          if (config.location) {
            matched = filterPostingsByLocation(matched, config.location);
          }

          const savedCompany = await upsertCompany({
            name: company.name,
            careersUrl: company.careersUrl,
            domain: company.domain,
            industry: config.industry,
          });

          await touchCompanyScraped(savedCompany.id);

          for (const posting of matched) {
            const { isNew } = await upsertJobPosting({
              companyId: savedCompany.id,
              title: posting.title,
              url: posting.url,
              industry: config.industry,
              searchedTitle: posting.searchedTitle,
              location: posting.location ?? null,
            });
            if (isNew) newJobsCount += 1;
          }
        } catch (err) {
          errors.push(`Failed to scrape ${company.name} (${company.careersUrl}): ${errorMessage(err)}`);
        }

        await page.waitForTimeout(1_000);
      }
    } finally {
      await context.close();
    }
  });

  return newJobsCount;
}

export async function runScrape(config: AppConfig): Promise<ScrapeResult> {
  const run = await createScrapeRun({
    industry: config.industry,
    jobTitles: config.jobTitles,
  });

  const errors: string[] = [];
  let companiesFound = 0;
  let newJobsCount = 0;
  let notifiedCount = 0;

  try {
    const companies = await discoverCompanies(config);
    companiesFound = companies.length;
    newJobsCount = await scrapeDiscoveredCompanies(config, companies, errors);

    notifiedCount = await sendNotifications(config);

    await completeScrapeRun({
      id: run.id,
      status: 'success',
      companiesFound,
      newJobsCount,
      errorMessage: errors.length > 0 ? errors.join('\n') : null,
    });

    return {
      runId: run.id,
      status: 'success',
      discoveryMethod: config.discoveryMethod,
      companiesFound,
      newJobsCount,
      notifiedCount,
      errors,
    };
  } catch (err) {
    const message = errorMessage(err);
    errors.push(message);

    await completeScrapeRun({
      id: run.id,
      status: 'error',
      companiesFound,
      newJobsCount,
      errorMessage: errors.join('\n'),
    });

    return {
      runId: run.id,
      status: 'error',
      discoveryMethod: config.discoveryMethod,
      companiesFound,
      newJobsCount,
      notifiedCount,
      errors,
    };
  }
}
