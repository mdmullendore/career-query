import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function loadEnvFile(): void {
  const envPath = join(process.cwd(), '.env');
  if (!existsSync(envPath)) return;

  const content = readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

export function validateDatabaseUrl(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('DATABASE_URL is not a valid PostgreSQL connection URL.');
  }

  const isExamplePlaceholder =
    parsed.hostname === 'host'
    || (parsed.username === 'user' && parsed.password === 'password');

  if (isExamplePlaceholder) {
    throw new Error(
      'DATABASE_URL still uses the .env.example placeholder. '
      + 'Set it to your Neon connection string from https://console.neon.tech',
    );
  }
}
