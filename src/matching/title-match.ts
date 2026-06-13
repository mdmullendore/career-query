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
