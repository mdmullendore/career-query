export interface LocationMatchInput {
  title: string;
  location?: string | null;
}

export function matchesLocationFilter(
  posting: LocationMatchInput,
  locationFilter: string,
): boolean {
  const needle = locationFilter.toLowerCase().trim();
  if (!needle) return true;

  if (posting.location?.toLowerCase().includes(needle)) return true;
  if (posting.title.toLowerCase().includes(needle)) return true;

  return false;
}

export function filterPostingsByLocation<T extends LocationMatchInput>(
  postings: T[],
  locationFilter: string,
): T[] {
  return postings.filter((posting) => matchesLocationFilter(posting, locationFilter));
}
