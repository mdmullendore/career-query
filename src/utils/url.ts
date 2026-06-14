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

export function isLinkedInJobUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return hostname === 'linkedin.com' && parsed.pathname.startsWith('/jobs/');
  } catch {
    return false;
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
