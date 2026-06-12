const AGGREGATOR_DOMAINS = new Set([
  'indeed.com',
  'linkedin.com',
  'glassdoor.com',
  'ziprecruiter.com',
  'monster.com',
  'simplyhired.com',
  'dice.com',
  'boards.greenhouse.io',
  'jobs.lever.co',
]);

const CAREER_PATH_PATTERN = /\/(careers|jobs|company\/careers|about\/careers|work-with-us|join-us)(\/|$)/i;

const MULTI_PART_TLDS = new Set([
  'co.uk',
  'com.au',
  'co.nz',
  'co.jp',
  'com.br',
]);

export function extractHostname(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function extractRegistrableDomain(url: string): string | null {
  const hostname = extractHostname(url);
  if (!hostname) return null;

  const parts = hostname.split('.');
  if (parts.length <= 2) return hostname;

  const lastTwo = parts.slice(-2).join('.');
  const lastThree = parts.slice(-3).join('.');

  if (MULTI_PART_TLDS.has(lastTwo)) {
    return parts.slice(-3).join('.');
  }

  if (MULTI_PART_TLDS.has(lastThree)) {
    return lastThree;
  }

  return lastTwo;
}

export function isBlocklistedDomain(urlOrDomain: string): boolean {
  const domain = urlOrDomain.includes('://')
    ? extractRegistrableDomain(urlOrDomain)
    : urlOrDomain.toLowerCase().replace(/^www\./, '');

  if (!domain) return true;

  for (const blocked of AGGREGATOR_DOMAINS) {
    if (domain === blocked || domain.endsWith(`.${blocked}`)) {
      return true;
    }
  }

  return false;
}

export function isCareerPageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (isBlocklistedDomain(parsed.hostname)) return false;
    return CAREER_PATH_PATTERN.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function normalizeCareersUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.toLowerCase();

    const match = path.match(
      /^(\/(?:company\/)?careers|\/jobs|\/about\/careers|\/work-with-us|\/join-us)/i,
    );
    if (match) {
      parsed.pathname = match[1];
      parsed.search = '';
      parsed.hash = '';
      return parsed.toString().replace(/\/$/, '');
    }

    parsed.search = '';
    parsed.hash = '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return url;
  }
}

export function deriveCompanyName(domain: string): string {
  const label = domain.split('.')[0] ?? domain;
  return label
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function resolveUrl(href: string, baseUrl: string): string | null {
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return null;
  }
}

export function decodeDuckDuckGoRedirect(href: string): string | null {
  try {
    const url = new URL(href, 'https://duckduckgo.com');
    const uddg = url.searchParams.get('uddg');
    if (uddg) return decodeURIComponent(uddg);
    if (url.hostname !== 'duckduckgo.com') return url.toString();
    return null;
  } catch {
    return null;
  }
}

export function dedupeByKey<T>(items: T[], keyFn: (item: T) => string): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const item of items) {
    const key = keyFn(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }

  return result;
}
