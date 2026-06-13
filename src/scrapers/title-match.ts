import type { ExtractedJobPosting, MatchedJobPosting } from './types.js';

function titleKeywords(title: string): string[] {
  return title
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function matchesJobTitle(postingTitle: string, searchedTitle: string): boolean {
  const haystack = postingTitle.toLowerCase();
  const keywords = titleKeywords(searchedTitle);
  return keywords.length > 0 && keywords.every((keyword) => haystack.includes(keyword));
}

export function findMatchingSearchedTitle(
  postingTitle: string,
  jobTitles: string[],
): string | null {
  for (const title of jobTitles) {
    if (matchesJobTitle(postingTitle, title)) {
      return title;
    }
  }
  return null;
}

export function resolveSearchedTitle(postingTitle: string, jobTitles: string[]): string {
  return findMatchingSearchedTitle(postingTitle, jobTitles) ?? postingTitle;
}

export function filterPostingsByTitles(
  postings: ExtractedJobPosting[],
  jobTitles: string[],
): MatchedJobPosting[] {
  const matched: MatchedJobPosting[] = [];
  const seenUrls = new Set<string>();

  for (const posting of postings) {
    if (seenUrls.has(posting.url)) continue;

    const searchedTitle = findMatchingSearchedTitle(posting.title, jobTitles);
    if (!searchedTitle) continue;

    seenUrls.add(posting.url);
    matched.push({ ...posting, searchedTitle });
  }

  return matched;
}
