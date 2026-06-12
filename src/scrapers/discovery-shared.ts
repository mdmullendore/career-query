import type { DiscoveredCompany } from './types.js';
import {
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

export function buildSerpApiQuery(industry: string, jobTitle: string): string {
  return `${industry} ${jobTitle} jobs ${SEARCH_EXCLUSIONS.join(' ')}`;
}

export function buildBrowserSearchQuery(industry: string, jobTitle: string): string {
  const exclusions = SEARCH_EXCLUSIONS.join(' ');
  return `"${jobTitle}" ${industry} careers ${exclusions}`;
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

export function parseResultUrls(urls: string[]): DiscoveredCompany[] {
  const discovered = urls
    .map((url) => toDiscoveredCompany(url))
    .filter((company): company is DiscoveredCompany => company !== null);

  return dedupeByKey(discovered, (company) => company.domain);
}

export function mergeDiscoveredCompanies(
  merged: DiscoveredCompany[],
  found: DiscoveredCompany[],
  maxCompaniesPerRun: number,
): DiscoveredCompany[] {
  const combined = dedupeByKey([...merged, ...found], (company) => company.domain);
  return combined.slice(0, maxCompaniesPerRun);
}
