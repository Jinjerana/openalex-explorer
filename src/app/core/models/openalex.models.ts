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
  meta: { count: number; page: number | null; per_page: number };
  results: OpenAlexWork[];
}

/** View model used by the catalog UI. */
export interface Paper {
  id: string;
  title: string;
  year: number | null;
  authors: string[];
  authorsTruncated: boolean;
  citationCount: number;
  isOpenAccess: boolean;
  abstractPreview: string;
  url: string;
}
