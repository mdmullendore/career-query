import { GoogleGenerativeAI } from '@google/generative-ai';
import type { AppConfig } from '../config.js';
import { buildDefaultLlmPrompt } from '../config.js';
import { touchCompanyScraped, upsertCompany } from '../db/companies.js';
import { upsertDeadJobPosting } from '../db/dead-job-postings.js';
import { upsertJobPosting } from '../db/job-postings.js';
import { completeScrapeRun, createScrapeRun } from '../db/scrape-runs.js';
import { resolveSearchedTitle } from '../matching/title-match.js';
import { checkJobPostingUrl, isDeadJobPostingUrl } from '../utils/job-posting-url.js';
import { extractHostname, extractRegistrableDomain, isLinkedInJobUrl } from '../utils/url.js';
import { sendNotifications } from './notify.js';

export interface ParsedLlmJob {
  title: string;
  company: string;
  shortDescription: string;
  link: string;
}

export interface LlmScrapeResult {
  runId: number;
  status: 'success' | 'error';
  jobsFound: number;
  jobsStored: number;
  companiesFound: number;
  newJobsCount: number;
  notifiedCount: number;
  prompt: string;
  errors: string[];
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function stripJsonFence(raw: string): string {
  return raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function slugifyCompanyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'company';
}

function deriveLlmCompanyFields(job: ParsedLlmJob): { careersUrl: string; domain: string } {
  if (isLinkedInJobUrl(job.link)) {
    const companySlug = slugifyCompanyName(job.company);
    return {
      careersUrl: `https://www.linkedin.com/company/${companySlug}`,
      domain: 'linkedin.com',
    };
  }

  const hostname = extractHostname(job.link);
  const domain = extractRegistrableDomain(job.link) ?? hostname ?? 'unknown.local';

  try {
    const parsed = new URL(job.link);
    if (/^(job-boards\.)?boards\.greenhouse\.io$/i.test(parsed.hostname)) {
      const companySlug = parsed.pathname.split('/').filter(Boolean)[0];
      if (companySlug && companySlug !== 'embed') {
        return {
          careersUrl: `https://${parsed.hostname}/${companySlug}`,
          domain,
        };
      }
    }
  } catch {
    // fall through
  }

  const companySlug = slugifyCompanyName(job.company);
  const host = hostname ?? domain;
  return {
    careersUrl: `https://${host}/careers/${companySlug}`,
    domain,
  };
}

function parseJobResult(value: unknown): ParsedLlmJob | null {
  if (!isRecord(value)) return null;

  const title = typeof value.title === 'string' ? value.title.trim() : '';
  const company = typeof value.company === 'string' ? value.company.trim() : '';
  const shortDescription =
    typeof value.short_description === 'string' ? value.short_description.trim() : '';
  const link = typeof value.link === 'string' ? value.link.trim() : '';

  if (!title || !company || !link) return null;

  try {
    new URL(link);
  } catch {
    return null;
  }

  return { title, company, shortDescription, link };
}

export function parseLlmJobResults(raw: string): ParsedLlmJob[] {
  const parsed: unknown = JSON.parse(stripJsonFence(raw));
  if (!Array.isArray(parsed)) {
    throw new Error('Gemini response must be a JSON array');
  }

  const results: ParsedLlmJob[] = [];
  for (const item of parsed) {
    const job = parseJobResult(item);
    if (job) results.push(job);
  }

  if (results.length === 0) {
    throw new Error('Gemini response did not contain any valid job objects');
  }

  return results;
}

async function queryGemini(config: AppConfig, prompt: string): Promise<string> {
  const genAI = new GoogleGenerativeAI(config.geminiApiKey);
  const model = genAI.getGenerativeModel({
    model: config.geminiModel,
    generationConfig: {
      responseMimeType: 'application/json',
    },
  });

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  if (!text) {
    throw new Error('Gemini returned an empty response');
  }

  return text;
}

async function persistLlmJobs(
  config: AppConfig,
  jobs: ParsedLlmJob[],
  errors: string[],
): Promise<{ jobsStored: number; newJobsCount: number; companiesFound: number }> {
  let jobsStored = 0;
  let newJobsCount = 0;
  const savedCompanyIds = new Set<number>();

  for (const job of jobs) {
    try {
      const urlCheck = await checkJobPostingUrl(job.link);
      if (!urlCheck.reachable) {
        if (isDeadJobPostingUrl(urlCheck)) {
          const searchedTitle = resolveSearchedTitle(job.title, config.jobTitles);
          await upsertDeadJobPosting({
            companyName: job.company,
            title: job.title,
            url: job.link,
            industry: config.industry,
            searchedTitle,
            location: config.location,
            shortDescription: job.shortDescription || null,
            httpStatusCode: urlCheck.statusCode!,
            failureReason: urlCheck.reason ?? `HTTP ${urlCheck.statusCode}`,
          });
        }

        errors.push(
          `Skipped "${job.title}" at ${job.company}: unreachable job URL (${urlCheck.reason ?? 'unknown'})`,
        );
        continue;
      }

      const { careersUrl, domain } = deriveLlmCompanyFields(job);
      const savedCompany = await upsertCompany({
        name: job.company,
        careersUrl,
        domain,
        industry: config.industry,
      });

      savedCompanyIds.add(savedCompany.id);
      await touchCompanyScraped(savedCompany.id);

      const searchedTitle = resolveSearchedTitle(job.title, config.jobTitles);
      const { isNew } = await upsertJobPosting({
        companyId: savedCompany.id,
        title: job.title,
        url: job.link,
        industry: config.industry,
        searchedTitle,
        location: config.location,
      });

      jobsStored += 1;
      if (isNew) newJobsCount += 1;
    } catch (err) {
      errors.push(
        `Failed to store "${job.title}" at ${job.company}: ${errorMessage(err)}`,
      );
    }
  }

  return { jobsStored, newJobsCount, companiesFound: savedCompanyIds.size };
}

export async function runLlmScrape(config: AppConfig): Promise<LlmScrapeResult> {
  const prompt = config.geminiPrompt ?? buildDefaultLlmPrompt(config);
  const run = await createScrapeRun({
    industry: config.industry,
    jobTitles: config.jobTitles,
  });

  const errors: string[] = [];
  let jobsFound = 0;
  let jobsStored = 0;
  let companiesFound = 0;
  let newJobsCount = 0;
  let notifiedCount = 0;

  try {
    const raw = await queryGemini(config, prompt);
    const jobs = parseLlmJobResults(raw);
    jobsFound = jobs.length;

    const persisted = await persistLlmJobs(config, jobs, errors);
    jobsStored = persisted.jobsStored;
    companiesFound = persisted.companiesFound;
    newJobsCount = persisted.newJobsCount;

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
      jobsFound,
      jobsStored,
      companiesFound,
      newJobsCount,
      notifiedCount,
      prompt,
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
      jobsFound,
      jobsStored,
      companiesFound,
      newJobsCount,
      notifiedCount,
      prompt,
      errors,
    };
  }
}
