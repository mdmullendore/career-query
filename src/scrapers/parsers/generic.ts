import type { Page } from 'playwright-core';
import type { ExtractedJobPosting } from '../types.js';
import { dedupeByKey, resolveUrl } from '../utils.js';

const JOB_LINK_PATTERN = /\/(jobs|careers|apply|postings|position|opening)(\/|$)/i;

const GENERIC_TITLES = new Set([
  'careers',
  'jobs',
  'job openings',
  'open roles',
  'see open roles',
  'view jobs',
  'current openings',
  'join us',
  'work with us',
]);

function isGenericJobTitle(title: string): boolean {
  return GENERIC_TITLES.has(title.toLowerCase().trim());
}

function isJobDetailUrl(url: string, baseUrl: string): boolean {
  try {
    const parsed = new URL(url);
    const base = new URL(baseUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const lastSegment = segments.at(-1)?.toLowerCase() ?? '';

    if (parsed.pathname === base.pathname) return false;
    if (['careers', 'jobs', 'join-us', 'work-with-us'].includes(lastSegment)) return false;

    return JOB_LINK_PATTERN.test(parsed.pathname) || segments.length >= 3;
  } catch {
    return true;
  }
}

function cleanTitle(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

async function collectAnchorPostings(
  page: Page,
  baseUrl: string,
  selector: string,
): Promise<ExtractedJobPosting[]> {
  const postings = await page.$$eval(
    selector,
    (anchors, patternSource) => {
      const pattern = new RegExp(patternSource, 'i');
      const results: Array<{ title: string; url: string }> = [];

      for (const anchor of anchors) {
        const href = anchor.getAttribute('href');
        if (!href) continue;

        const title = (anchor.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (!title || title.length < 3 || title.length > 200) continue;
        if (!pattern.test(href)) continue;
        if (GENERIC_TITLES.has(title.toLowerCase())) continue;

        results.push({ title, url: href });
      }

      return results;
    },
    JOB_LINK_PATTERN.source,
  );

  const resolved: ExtractedJobPosting[] = [];
  for (const posting of postings) {
    const url = resolveUrl(posting.url, baseUrl);
    if (!url) continue;
    if (isGenericJobTitle(posting.title)) continue;
    if (!isJobDetailUrl(url, baseUrl)) continue;
    resolved.push({ title: cleanTitle(posting.title), url });
  }

  return resolved;
}

async function collectHeadingPostings(page: Page, baseUrl: string): Promise<ExtractedJobPosting[]> {
  return page.$$eval(
    'h1, h2, h3, h4',
    (headings, base) => {
      const results: Array<{ title: string; url: string }> = [];
      const jobPattern =
        /\b(engineer|developer|designer|manager|analyst|director|specialist|lead|architect|scientist|coordinator|administrator|consultant)\b/i;

      for (const heading of headings) {
        const title = (heading.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (!title || title.length < 5 || title.length > 150) continue;
        if (!jobPattern.test(title)) continue;

        const link =
          heading.querySelector('a[href]') ??
          heading.closest('a[href]') ??
          heading.parentElement?.querySelector('a[href]');

        const href = link?.getAttribute('href');
        if (!href) continue;

        results.push({ title, url: href });
      }

      return results;
    },
    baseUrl,
  ).then((postings) => {
    const resolved: ExtractedJobPosting[] = [];
    for (const posting of postings) {
      const url = resolveUrl(posting.url, baseUrl);
      if (!url) continue;
      resolved.push({ title: cleanTitle(posting.title), url });
    }
    return resolved;
  });
}

export async function parseGenericJobs(page: Page): Promise<ExtractedJobPosting[]> {
  const baseUrl = page.url();
  const fromAnchors = await collectAnchorPostings(page, baseUrl, 'a[href]');
  const fromHeadings = await collectHeadingPostings(page, baseUrl);

  return dedupeByKey([...fromAnchors, ...fromHeadings], (posting) => posting.url);
}
