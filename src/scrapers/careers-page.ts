import type { Page } from 'playwright-core';
import type { ExtractedJobPosting } from './types.js';
import { parseJobPostings } from './parsers/index.js';
import { resolveUrl } from './utils.js';

const COOKIE_BUTTON_PATTERN =
  /accept all|accept cookies|allow all|agree|got it|i understand|continue/i;

const JOBS_INDEX_LINK_PATTERN =
  /see open roles|view open positions|open roles|view jobs|see all jobs|browse jobs|current openings|open positions/i;

async function dismissCookieBanners(page: Page): Promise<void> {
  const selectors = [
    '#onetrust-accept-btn-handler',
    '[data-testid="cookie-accept"]',
    'button[id*="accept"]',
    'button[class*="accept"]',
    'button[aria-label*="Accept"]',
  ];

  for (const selector of selectors) {
    const button = page.locator(selector).first();
    if (await button.isVisible({ timeout: 500 }).catch(() => false)) {
      await button.click({ timeout: 2_000 }).catch(() => undefined);
      await page.waitForTimeout(500);
      return;
    }
  }

  const textButton = page.getByRole('button', { name: COOKIE_BUTTON_PATTERN }).first();
  if (await textButton.isVisible({ timeout: 500 }).catch(() => false)) {
    await textButton.click({ timeout: 2_000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
}

async function followJobsIndexLink(page: Page): Promise<void> {
  const cta = page.locator('a, button').filter({ hasText: JOBS_INDEX_LINK_PATTERN }).first();
  if (await cta.isVisible({ timeout: 1_000 }).catch(() => false)) {
    const tagName = await cta.evaluate((el) => el.tagName.toLowerCase());
    if (tagName === 'a') {
      const href = await cta.getAttribute('href');
      const targetUrl = href ? resolveUrl(href, page.url()) : null;
      if (targetUrl) {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
        await page.waitForTimeout(1_500);
        return;
      }
    }

    await cta.click({ timeout: 5_000 }).catch(() => undefined);
    await page.waitForLoadState('domcontentloaded', { timeout: 15_000 }).catch(() => undefined);
    await page.waitForTimeout(1_500);
    return;
  }

  const link = page.getByRole('link', { name: JOBS_INDEX_LINK_PATTERN }).first();
  if (await link.isVisible({ timeout: 1_000 }).catch(() => false)) {
    const href = await link.getAttribute('href');
    const targetUrl = href ? resolveUrl(href, page.url()) : null;
    if (targetUrl) {
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await page.waitForTimeout(1_500);
      return;
    }
    await link.click({ timeout: 5_000 }).catch(() => undefined);
    await page.waitForLoadState('domcontentloaded', { timeout: 15_000 }).catch(() => undefined);
    await page.waitForTimeout(1_500);
    return;
  }

  const jobsHref = await page.$$eval('a[href]', (anchors) => {
    const pattern =
      /\/(jobs|careers\/jobs|company\/careers\/jobs|open-positions|openings)(\/|$)/i;
    for (const anchor of anchors) {
      const href = anchor.getAttribute('href');
      if (href && pattern.test(href)) return href;
    }
    return null;
  });

  if (jobsHref) {
    const targetUrl = resolveUrl(jobsHref, page.url());
    if (targetUrl && targetUrl !== page.url()) {
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    }
  }
}

export async function scrapeCareersPage(
  page: Page,
  careersUrl: string,
): Promise<ExtractedJobPosting[]> {
  await page.goto(careersUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await dismissCookieBanners(page);
  await followJobsIndexLink(page);

  let postings = await parseJobPostings(page);

  if (postings.length === 0) {
    await page.waitForTimeout(2_000);
    postings = await parseJobPostings(page);
  }

  return postings;
}

export { dismissCookieBanners, followJobsIndexLink };
