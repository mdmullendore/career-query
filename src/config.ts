import { loadEnvFile } from './db/env.js';

let envLoaded = false;

function ensureEnvLoaded(): void {
  if (envLoaded) return;
  loadEnvFile();
  envLoaded = true;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalInt(name: string, defaultValue: number): number {
  const raw = process.env[name];
  if (!raw) return defaultValue;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be an integer`);
  }
  return parsed;
}

export function parseJobTitles(raw: string): string[] {
  return raw.split(',').map((t) => t.trim()).filter(Boolean);
}

export function buildDefaultLlmPrompt(config: AppConfig): string {
  const locationPart = config.location ? `${config.location} ` : '';
  const titles = config.jobTitles.join(' or ');
  return (
    `Search the live web right now for exactly ${config.maxCompaniesPerRun} ${locationPart}${titles} jobs posted within the past 3 hours in the ${config.industry} industry.

Return the results in an array of JSON objects. Each object must have these exact keys:

- "title": Job title
- "company": Employer name
- "short_description": 1-sentence summary of company and tech stack
- "link": The absolute, valid URL to the direct job listing

Strict Rules:
1. Do not use your internal knowledge cutoff data; you must execute a live web search.
2. Only include jobs explicitly posted within the last week. Deduplicate by company.
3. Every URL must be active, direct, and verifiable. Do not hallucinate links.
4. LinkedIn job posting URLs (linkedin.com/jobs/...) are allowed when they link to a specific listing.`
  );
}

export interface AppConfig {
  industry: string;
  jobTitles: string[];
  location: string | null;
  databaseUrl: string;
  resendApiKey: string;
  notificationEmail: string;
  resendFromEmail: string;
  cronSecret: string;
  maxCompaniesPerRun: number;
  notificationCooldownDays: number;
  geminiApiKey: string;
  geminiModel: string;
  geminiPrompt: string | null;
}

export function loadConfig(): AppConfig {
  ensureEnvLoaded();
  const jobTitlesRaw = requireEnv('JOB_TITLES');
  const jobTitles = parseJobTitles(jobTitlesRaw);

  if (jobTitles.length === 0) {
    throw new Error('JOB_TITLES must contain at least one title');
  }

  const location = process.env.LOCATION?.trim() || null;

  return {
    industry: requireEnv('INDUSTRY'),
    jobTitles,
    location,
    databaseUrl: requireEnv('DATABASE_URL'),
    resendApiKey: requireEnv('RESEND_API_KEY'),
    notificationEmail: requireEnv('NOTIFICATION_EMAIL'),
    resendFromEmail: requireEnv('RESEND_FROM_EMAIL'),
    cronSecret: requireEnv('CRON_SECRET'),
    maxCompaniesPerRun: optionalInt('MAX_COMPANIES_PER_RUN', 15),
    notificationCooldownDays: optionalInt('NOTIFICATION_COOLDOWN_DAYS', 30),
    geminiApiKey: requireEnv('GEMINI_API_KEY'),
    geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest',
    geminiPrompt: process.env.GEMINI_PROMPT?.trim() || null,
  };
}
