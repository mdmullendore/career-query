import type { Page } from 'playwright-core';
import type { DiscoveredCompany } from './types.js';
import {
  buildBrowserSearchQuery,
  mergeDiscoveredCompanies,
  parseResultUrls,
} from './discovery-shared.js';
import {
  decodeDuckDuckGoRedirect,
} from './utils.js';

const CAPTCHA_PATTERNS = [/captcha/i, /unusual traffic/i, /verify you are human/i];

async function detectBlockedSearch(page: Page): Promise<boolean> {
  const title = (await page.title()).toLowerCase();
  if (title.includes('captcha') || title.includes('unusual traffic')) return true;

  const bodyText = await page.locator('body').innerText().catch(() => '');
  return CAPTCHA_PATTERNS.some((pattern) => pattern.test(bodyText));
}

async function parseBraveSearchLinks(page: Page): Promise<string[]> {
  const hrefs = await page.$$eval('#results a[href^="http"]', (anchors) =>
    anchors
      .map((anchor) => anchor.getAttribute('href'))
      .filter((href): href is string => Boolean(href)),
  );

  return [...new Set(hrefs)];
}

async function parseDuckDuckGoSearchLinks(page: Page): Promise<string[]> {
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

async function searchBrave(page: Page, query: string): Promise<DiscoveredCompany[]> {
  const searchUrl = `https://search.brave.com/search?q=${encodeURIComponent(query)}`;
  await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(1_500);

  if (await detectBlockedSearch(page)) {
    console.warn('Brave search blocked or captcha detected');
    return [];
  }

  const resultUrls = await parseBraveSearchLinks(page);
  return parseResultUrls(resultUrls);
}

async function searchDuckDuckGo(page: Page, query: string): Promise<DiscoveredCompany[]> {
  const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(1_000);

  const content = await page.content();
  if (content.includes('If this persists, please') || (await detectBlockedSearch(page))) {
    console.warn('DuckDuckGo search blocked or unavailable');
    return [];
  }

  const resultUrls = await parseDuckDuckGoSearchLinks(page);
  return parseResultUrls(resultUrls);
}

async function searchForCompanies(page: Page, query: string): Promise<DiscoveredCompany[]> {
  const braveResults = await searchBrave(page, query);
  if (braveResults.length > 0) return braveResults;

  console.warn('Brave returned no career pages; falling back to DuckDuckGo');
  return searchDuckDuckGo(page, query);
}

export async function discoverCompaniesForTitle(
  page: Page,
  industry: string,
  jobTitle: string,
): Promise<DiscoveredCompany[]> {
  const query = buildBrowserSearchQuery(industry, jobTitle);
  return searchForCompanies(page, query);
}

export async function discoverCompaniesViaBrowser(
  page: Page,
  industry: string,
  jobTitles: string[],
  maxCompaniesPerRun: number,
): Promise<DiscoveredCompany[]> {
  let merged: DiscoveredCompany[] = [];

  for (const jobTitle of jobTitles) {
    const found = await discoverCompaniesForTitle(page, industry, jobTitle);
    merged = mergeDiscoveredCompanies(merged, found, maxCompaniesPerRun);

    if (merged.length >= maxCompaniesPerRun) {
      return merged;
    }

    await page.waitForTimeout(1_500);
  }

  return merged;
}

/** @deprecated Use discoverCompaniesViaBrowser */
export async function discoverCompanies(
  page: Page,
  industry: string,
  jobTitles: string[],
  maxCompaniesPerRun: number,
): Promise<DiscoveredCompany[]> {
  return discoverCompaniesViaBrowser(page, industry, jobTitles, maxCompaniesPerRun);
}

export { buildBrowserSearchQuery as buildSearchQuery };
