import type { Page } from 'playwright-core';
import type { ExtractedJobPosting } from '../types.js';
import { dedupeByKey } from '../utils.js';
import { hasAtsEmbed, parseAtsEmbedJobs } from './ats-embed.js';
import { parseGenericJobs } from './generic.js';

export async function parseJobPostings(page: Page): Promise<ExtractedJobPosting[]> {
  const layered: ExtractedJobPosting[] = [];

  if (await hasAtsEmbed(page)) {
    const atsPostings = await parseAtsEmbedJobs(page);
    layered.push(...atsPostings);
  }

  if (layered.length === 0) {
    layered.push(...(await parseGenericJobs(page)));
  } else {
    const genericPostings = await parseGenericJobs(page);
    layered.push(...genericPostings);
  }

  return dedupeByKey(layered, (posting) => posting.url);
}

export { parseAtsEmbedJobs, parseGenericJobs };
