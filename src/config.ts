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

export interface AppConfig {
  industry: string;
  jobTitles: string[];
  databaseUrl: string;
  resendApiKey: string;
  notificationEmail: string;
  resendFromEmail: string;
  cronSecret: string;
  maxCompaniesPerRun: number;
  notificationCooldownDays: number;
}

export function loadConfig(): AppConfig {
  const jobTitlesRaw = requireEnv('JOB_TITLES');
  const jobTitles = parseJobTitles(jobTitlesRaw);

  if (jobTitles.length === 0) {
    throw new Error('JOB_TITLES must contain at least one title');
  }

  return {
    industry: requireEnv('INDUSTRY'),
    jobTitles,
    databaseUrl: requireEnv('DATABASE_URL'),
    resendApiKey: requireEnv('RESEND_API_KEY'),
    notificationEmail: requireEnv('NOTIFICATION_EMAIL'),
    resendFromEmail: requireEnv('RESEND_FROM_EMAIL'),
    cronSecret: requireEnv('CRON_SECRET'),
    maxCompaniesPerRun: optionalInt('MAX_COMPANIES_PER_RUN', 10),
    notificationCooldownDays: optionalInt('NOTIFICATION_COOLDOWN_DAYS', 30),
  };
}
