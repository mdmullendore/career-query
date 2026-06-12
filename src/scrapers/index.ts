export type { DiscoveredCompany, ExtractedJobPosting, MatchedJobPosting } from './types.js';

export {
  createBrowserContext,
  isServerlessEnvironment,
  launchBrowser,
  withBrowser,
} from './browser.js';

export {
  buildSearchQuery,
  discoverCompanies,
  discoverCompaniesForTitle,
} from './discovery.js';

export {
  dismissCookieBanners,
  followJobsIndexLink,
  scrapeCareersPage,
} from './careers-page.js';

export {
  filterPostingsByTitles,
  findMatchingSearchedTitle,
  matchesJobTitle,
} from './title-match.js';

export { parseJobPostings, parseAtsEmbedJobs, parseGenericJobs } from './parsers/index.js';

export {
  decodeDuckDuckGoRedirect,
  dedupeByKey,
  deriveCompanyName,
  extractRegistrableDomain,
  isBlocklistedDomain,
  isCareerPageUrl,
  normalizeCareersUrl,
  resolveUrl,
} from './utils.js';
