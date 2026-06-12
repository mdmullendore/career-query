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

export type DiscoveryMethod = 'serpapi' | 'browser';

function parseDiscoveryMethod(raw: string | undefined): DiscoveryMethod {
  if (!raw || raw === 'serpapi') return 'serpapi';
  if (raw === 'browser') return 'browser';
  throw new Error('DISCOVERY_METHOD must be "serpapi" or "browser"');
}

export interface AppConfig {
  industry: string;
  jobTitles: string[];
  discoveryMethod: DiscoveryMethod;
  serpApiKey: string | null;
  databaseUrl: string;
  resendApiKey: string;
  notificationEmail: string;
  resendFromEmail: string;
  cronSecret: string;
  maxCompaniesPerRun: number;
  notificationCooldownDays: number;
}

export function loadConfig(): AppConfig {
  ensureEnvLoaded();
  const jobTitlesRaw = requireEnv('JOB_TITLES');
  const jobTitles = parseJobTitles(jobTitlesRaw);

  if (jobTitles.length === 0) {
    throw new Error('JOB_TITLES must contain at least one title');
  }

  const discoveryMethod = parseDiscoveryMethod(process.env.DISCOVERY_METHOD);
  const serpApiKey = process.env.SERPAPI_API_KEY ?? null;

  if (discoveryMethod === 'serpapi' && !serpApiKey) {
    throw new Error('SERPAPI_API_KEY is required when DISCOVERY_METHOD=serpapi');
  }

  return {
    industry: requireEnv('INDUSTRY'),
    jobTitles,
    discoveryMethod,
    serpApiKey,
    databaseUrl: requireEnv('DATABASE_URL'),
    resendApiKey: requireEnv('RESEND_API_KEY'),
    notificationEmail: requireEnv('NOTIFICATION_EMAIL'),
    resendFromEmail: requireEnv('RESEND_FROM_EMAIL'),
    cronSecret: requireEnv('CRON_SECRET'),
    maxCompaniesPerRun: optionalInt('MAX_COMPANIES_PER_RUN', 10),
    notificationCooldownDays: optionalInt('NOTIFICATION_COOLDOWN_DAYS', 30),
  };
}
