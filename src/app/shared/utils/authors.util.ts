import { Authorship } from '../../core/models/openalex.models';

export interface MainAuthors {
  names: string[];
  truncated: boolean;
}

/** Returns the first `max` author names and whether more authors exist. */
export function mainAuthors(authorships: Authorship[] | null | undefined, max = 3): MainAuthors {
  const names = (authorships ?? [])
    .map((authorship) => authorship.author?.display_name?.trim())
    .filter((name): name is string => !!name);
  return { names: names.slice(0, max), truncated: names.length > max };
}
