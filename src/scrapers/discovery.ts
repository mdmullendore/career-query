import type { Page } from 'playwright-core';
import type { DiscoveredCompany } from './types.js';
import {
  decodeDuckDuckGoRedirect,
  dedupeByKey,
  deriveCompanyName,
  extractRegistrableDomain,
  isBlocklistedDomain,
  isCareerPageUrl,
  normalizeCareersUrl,
} from './utils.js';

const SEARCH_EXCLUSIONS = [
  '-site:indeed.com',
  '-site:linkedin.com',
  '-site:glassdoor.com',
  '-site:ziprecruiter.com',
  '-site:monster.com',
  '-site:simplyhired.com',
  '-site:dice.com',
];

const CAPTCHA_PATTERNS = [/captcha/i, /unusual traffic/i, /verify you are human/i];

function buildSearchQuery(industry: string, jobTitle: string): string {
  const exclusions = SEARCH_EXCLUSIONS.join(' ');
  return `"${jobTitle}" ${industry} careers ${exclusions}`;
}

async function detectBlockedSearch(page: Page): Promise<boolean> {
  const content = await page.content();
  return CAPTCHA_PATTERNS.some((pattern) => pattern.test(content));
}

async function parseSearchResultLinks(page: Page): Promise<string[]> {
  const hrefs = await page.$$eval('a.result__a, a.result-link, a[data-testid="result-title-a"]', (anchors) =>
    anchors
      .map((anchor) => anchor.getAttribute('href'))
      .filter((href): href is string => Boolean(href)),
  );

  const urls: string[] = [];
  for (const href of hrefs) {
    const decoded = decodeDuckDuckGoRedirect(href) ?? href;
    if (decoded.startsWith('http')) urls.push(decoded);
  }

  return urls;
}

function toDiscoveredCompany(url: string): DiscoveredCompany | null {
  if (!isCareerPageUrl(url)) return null;

  const domain = extractRegistrableDomain(url);
  if (!domain || isBlocklistedDomain(domain)) return null;

  const careersUrl = normalizeCareersUrl(url);
  return {
    name: deriveCompanyName(domain),
    careersUrl,
    domain,
  };
}

export async function discoverCompaniesForTitle(
  page: Page,
  industry: string,
  jobTitle: string,
): Promise<DiscoveredCompany[]> {
  const query = buildSearchQuery(industry, jobTitle);
  const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

  await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(1_000);

  if (await detectBlockedSearch(page)) {
    console.warn(`Search blocked or captcha detected for title "${jobTitle}"`);
    return [];
  }

  const resultUrls = await parseSearchResultLinks(page);
  const discovered = resultUrls
    .map((url) => toDiscoveredCompany(url))
    .filter((company): company is DiscoveredCompany => company !== null);

  return dedupeByKey(discovered, (company) => company.domain);
}

export async function discoverCompanies(
  page: Page,
  industry: string,
  jobTitles: string[],
  maxCompaniesPerRun: number,
): Promise<DiscoveredCompany[]> {
  const merged: DiscoveredCompany[] = [];

  for (const jobTitle of jobTitles) {
    const found = await discoverCompaniesForTitle(page, industry, jobTitle);
    merged.push(...found);

    const deduped = dedupeByKey(merged, (company) => company.domain);
    merged.length = 0;
    merged.push(...deduped);

    if (merged.length >= maxCompaniesPerRun) {
      return merged.slice(0, maxCompaniesPerRun);
    }

    await page.waitForTimeout(1_500);
  }

  return merged.slice(0, maxCompaniesPerRun);
}

export { buildSearchQuery };
