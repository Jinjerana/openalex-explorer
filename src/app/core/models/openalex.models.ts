/** Maps each word of an abstract to the positions where it occurs. */
export type AbstractInvertedIndex = Record<string, number[]>;

export interface OpenAlexAuthor {
  id: string | null;
  display_name: string | null;
}

export interface Authorship {
  author_position?: string;
  author: OpenAlexAuthor | null;
}

export interface OpenAccess {
  is_oa: boolean;
  oa_status?: string | null;
  oa_url?: string | null;
}

/** The subset of an OpenAlex work that the app requests via `select`. */
export interface OpenAlexWork {
  id: string;
  doi: string | null;
  display_name: string | null;
  publication_year: number | null;
  authorships: Authorship[] | null;
  cited_by_count: number | null;
  open_access: OpenAccess | null;
  abstract_inverted_index: AbstractInvertedIndex | null;
}

export interface OpenAlexResponse {
  /** `next_cursor` is set only for cursor paging; it is null after the last page. */
  meta: { count: number; page: number | null; per_page: number; next_cursor?: string | null };
  results: OpenAlexWork[];
}

/** View model used by the catalog UI. */
export interface Paper {
  id: string;
  title: string;
  year: number | null;
  /** The first authors, shown on the card. */
  authors: string[];
  authorsTruncated: boolean;
  allAuthors: string[];
  citationCount: number;
  isOpenAccess: boolean;
  /** Full plain text; empty when OpenAlex has no abstract. */
  abstract: string;
  url: string;
}

export type SortOrder = 'relevance' | 'cited' | 'newest';

/** What the user asks for. OpenAlex filters and sorts on the server. */
export interface WorksQuery {
  /** Free text; empty means all works. */
  search: string;
  yearFrom: number | null;
  yearTo: number | null;
  sort: SortOrder;
}

/** One page of results, the total number of matching works, and the cursor for the next page. */
export interface WorksPage {
  papers: Paper[];
  total: number;
  /** Pass to `getWorks` to get the next page; null when there are no more pages. */
  nextCursor: string | null;
}
