import type { Frame, Page } from 'playwright-core';
import type { ExtractedJobPosting } from '../types.js';
import { dedupeByKey, resolveUrl } from '../utils.js';

const ATS_HOST_PATTERNS = [
  /boards\.greenhouse\.io/i,
  /jobs\.lever\.co/i,
  /jobs\.ashbyhq\.com/i,
  /apply\.workable\.com/i,
];

const ATS_SELECTORS = [
  '.opening a[href]',
  '.posting-title a[href]',
  '.posting a[href]',
  '[data-qa="posting-name"]',
  'a[href*="/jobs/"]',
  'a[href*="/job/"]',
  'a[href*="/careers/"]',
  'a[href*="/apply/"]',
];

const ATS_CONTAINER_SELECTORS = ['.opening', '.posting', '[data-qa="posting"]'];

const LOCATION_SELECTORS = [
  '.location',
  '.sort-by-location',
  '[data-qa="posting-location"]',
  '.posting-categories .location',
];

function cleanTitle(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function cleanLocation(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : null;
}

async function extractFromContainers(
  frame: Frame,
  baseUrl: string,
): Promise<ExtractedJobPosting[]> {
  const postings = await frame
    .$$eval(
      ATS_CONTAINER_SELECTORS.join(', '),
      (containers, locationSelectors) => {
        const results: Array<{ title: string; url: string; location: string | null }> = [];

        for (const container of containers) {
          const anchor =
            container.querySelector('a[href].posting-title') ??
            container.querySelector('a[href]');
          const href = anchor?.getAttribute('href');
          if (!href) continue;

          const title = (anchor?.textContent ?? '').replace(/\s+/g, ' ').trim();
          if (!title || title.length < 3 || title.length > 200) continue;

          let location: string | null = null;
          for (const selector of locationSelectors) {
            const locationEl = container.querySelector(selector);
            const value = locationEl?.textContent?.replace(/\s+/g, ' ').trim();
            if (value) {
              location = value;
              break;
            }
          }

          results.push({ title, url: href, location });
        }

        return results;
      },
      LOCATION_SELECTORS,
    )
    .catch(() => [] as Array<{ title: string; url: string; location: string | null }>);

  const resolved: ExtractedJobPosting[] = [];
  for (const posting of postings) {
    const url = resolveUrl(posting.url, baseUrl);
    if (!url) continue;
    resolved.push({
      title: cleanTitle(posting.title),
      url,
      location: cleanLocation(posting.location),
    });
  }

  return dedupeByKey(resolved, (posting) => posting.url);
}

async function extractFromFrame(frame: Frame, baseUrl: string): Promise<ExtractedJobPosting[]> {
  const fromContainers = await extractFromContainers(frame, baseUrl);
  if (fromContainers.length > 0) return fromContainers;

  const allPostings: ExtractedJobPosting[] = [];

  for (const selector of ATS_SELECTORS) {
    const batch = await frame
      .$$eval(
        selector,
        (elements) =>
          elements
            .map((element) => {
              const anchor =
                element.tagName === 'A'
                  ? element
                  : element.querySelector('a[href]') ?? element.closest('a[href]');

              const href = anchor?.getAttribute('href');
              if (!href) return null;

              const title = (anchor?.textContent ?? element.textContent ?? '')
                .replace(/\s+/g, ' ')
                .trim();

              if (!title || title.length < 3 || title.length > 200) return null;
              return { title, url: href, location: null as string | null };
            })
            .filter((item): item is { title: string; url: string; location: string | null } => item !== null),
      )
      .catch(() => [] as Array<{ title: string; url: string; location: string | null }>);

    for (const posting of batch) {
      const url = resolveUrl(posting.url, baseUrl);
      if (!url) continue;
      allPostings.push({ title: cleanTitle(posting.title), url, location: posting.location });
    }
  }

  return dedupeByKey(allPostings, (posting) => posting.url);
}

async function findAtsFrames(page: Page): Promise<Frame[]> {
  const frames: Frame[] = [];

  for (const frame of page.frames()) {
    const frameUrl = frame.url();
    if (ATS_HOST_PATTERNS.some((pattern) => pattern.test(frameUrl))) {
      frames.push(frame);
    }
  }

  return frames;
}

async function findAtsIframes(page: Page): Promise<Frame[]> {
  const iframeSrcs = await page.$$eval('iframe[src]', (iframes) =>
    iframes
      .map((iframe) => iframe.getAttribute('src'))
      .filter((src): src is string => Boolean(src)),
  );

  const frames: Frame[] = [];
  for (const src of iframeSrcs) {
    if (!ATS_HOST_PATTERNS.some((pattern) => pattern.test(src))) continue;
    const frame = page.frames().find((candidate) => candidate.url().includes(src));
    if (frame) frames.push(frame);
  }

  return frames;
}

async function pageHasAtsMarker(page: Page): Promise<boolean> {
  const patterns = ATS_HOST_PATTERNS.map((pattern) => pattern.source);
  return page
    .$$eval(
      'iframe[src], script[src], a[href]',
      (elements, patternSources) => {
        const compiled = patternSources.map((source) => new RegExp(source, 'i'));
        return elements.some((element) => {
          const value =
            element.getAttribute('src') ??
            element.getAttribute('href') ??
            '';
          return compiled.some((pattern) => pattern.test(value));
        });
      },
      patterns,
    )
    .catch(() => false);
}

export async function parseAtsEmbedJobs(page: Page): Promise<ExtractedJobPosting[]> {
  const baseUrl = page.url();
  const frames = dedupeByKey(
    [...(await findAtsFrames(page)), ...(await findAtsIframes(page))],
    (frame) => frame.url(),
  );

  if (frames.length === 0) {
    if (!(await pageHasAtsMarker(page))) return [];
    return extractFromFrame(page.mainFrame(), baseUrl);
  }

  const allPostings: ExtractedJobPosting[] = [];
  for (const frame of frames) {
    const postings = await extractFromFrame(frame, frame.url() || baseUrl);
    allPostings.push(...postings);
  }

  return dedupeByKey(allPostings, (posting) => posting.url);
}

export async function hasAtsEmbed(page: Page): Promise<boolean> {
  if ((await findAtsFrames(page)).length > 0) return true;
  if ((await findAtsIframes(page)).length > 0) return true;
  return pageHasAtsMarker(page);
}
