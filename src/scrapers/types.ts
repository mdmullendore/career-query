export interface DiscoveredCompany {
  name: string;
  careersUrl: string;
  domain: string;
}

export interface ExtractedJobPosting {
  title: string;
  url: string;
  location?: string | null;
}

export interface MatchedJobPosting extends ExtractedJobPosting {
  searchedTitle: string;
}
