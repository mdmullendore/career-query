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
  discoverCompaniesViaBrowser,
} from './discovery.js';

export {
  buildSerpApiQuery,
  discoverCompaniesForTitleViaSerpApi,
  discoverCompaniesViaSerpApi,
  SERPAPI_LOCATION,
} from './serpapi-discovery.js';

export {
  buildSerpApiQuery as buildSerpApiSearchQuery,
  buildBrowserSearchQuery,
  parseResultUrls,
} from './discovery-shared.js';

export {
  dismissCookieBanners,
  followJobsIndexLink,
  scrapeCareersPage,
} from './careers-page.js';

export {
  filterPostingsByTitles,
  findMatchingSearchedTitle,
  matchesJobTitle,
  resolveSearchedTitle,
} from './title-match.js';

export {
  filterPostingsByLocation,
  matchesLocationFilter,
} from './location-match.js';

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
