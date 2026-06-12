import type { DiscoveredCompany } from './types.js';
import {
  buildSerpApiQuery,
  mergeDiscoveredCompanies,
  parseResultUrls,
} from './discovery-shared.js';

const SERPAPI_ENDPOINT = 'https://serpapi.com/search.json';
const SERPAPI_LOCATION = 'United States';

interface SerpApiOrganicResult {
  link?: string;
}

interface SerpApiResponse {
  organic_results?: SerpApiOrganicResult[];
  error?: string;
}

export async function discoverCompaniesViaSerpApi(
  apiKey: string,
  industry: string,
  jobTitles: string[],
  maxCompaniesPerRun: number,
): Promise<DiscoveredCompany[]> {
  let merged: DiscoveredCompany[] = [];

  for (const jobTitle of jobTitles) {
    const found = await discoverCompaniesForTitleViaSerpApi(apiKey, industry, jobTitle);
    merged = mergeDiscoveredCompanies(merged, found, maxCompaniesPerRun);

    if (merged.length >= maxCompaniesPerRun) {
      return merged;
    }
  }

  return merged;
}

export async function discoverCompaniesForTitleViaSerpApi(
  apiKey: string,
  industry: string,
  jobTitle: string,
): Promise<DiscoveredCompany[]> {
  const query = buildSerpApiQuery(industry, jobTitle);
  const params = new URLSearchParams({
    q: query,
    location: SERPAPI_LOCATION,
    hl: 'en',
    gl: 'us',
    google_domain: 'google.com',
    api_key: apiKey,
  });

  const response = await fetch(`${SERPAPI_ENDPOINT}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`SerpAPI request failed (${response.status}): ${await response.text()}`);
  }

  const data = (await response.json()) as SerpApiResponse;
  if (data.error) {
    throw new Error(`SerpAPI error: ${data.error}`);
  }

  const urls = (data.organic_results ?? [])
    .map((result) => result.link)
    .filter((link): link is string => Boolean(link));

  return parseResultUrls(urls);
}

export { buildSerpApiQuery, SERPAPI_LOCATION };
