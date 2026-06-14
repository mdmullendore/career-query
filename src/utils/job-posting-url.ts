import { isLinkedInJobUrl } from './url.js';

const REQUEST_TIMEOUT_MS = 15_000;
const USER_AGENT =
  'Mozilla/5.0 (compatible; CareerQuery/1.0; +https://github.com/career-query)';

export interface JobPostingUrlCheckResult {
  reachable: boolean;
  statusCode?: number;
  reason?: string;
}

export function isDeadJobPostingStatus(status: number): boolean {
  return status === 404 || status === 410;
}

export function isDeadJobPostingUrl(check: JobPostingUrlCheckResult): boolean {
  return check.statusCode !== undefined && isDeadJobPostingStatus(check.statusCode);
}

async function fetchStatus(url: string, method: 'HEAD' | 'GET'): Promise<number> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
    });
    return response.status;
  } finally {
    clearTimeout(timeout);
  }
}

async function probeUrl(url: string): Promise<number> {
  let status = await fetchStatus(url, 'HEAD');

  if (status === 405 || status === 501 || isDeadJobPostingStatus(status)) {
    status = await fetchStatus(url, 'GET');
  }

  return status;
}

export async function checkJobPostingUrl(url: string): Promise<JobPostingUrlCheckResult> {
  if (isLinkedInJobUrl(url)) {
    return { reachable: true };
  }

  try {
    const status = await probeUrl(url);

    if (isDeadJobPostingStatus(status)) {
      return { reachable: false, statusCode: status, reason: `HTTP ${status}` };
    }

    return { reachable: true, statusCode: status };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return { reachable: false, reason };
  }
}

export async function filterReachableJobPostings<T extends { url: string }>(
  items: T[],
): Promise<{
  reachable: T[];
  unreachable: Array<{ item: T; check: JobPostingUrlCheckResult }>;
}> {
  const checks = await Promise.all(
    items.map(async (item) => ({
      item,
      check: await checkJobPostingUrl(item.url),
    })),
  );

  const reachable: T[] = [];
  const unreachable: Array<{ item: T; check: JobPostingUrlCheckResult }> = [];

  for (const { item, check } of checks) {
    if (check.reachable) {
      reachable.push(item);
    } else {
      unreachable.push({ item, check });
    }
  }

  return { reachable, unreachable };
}
