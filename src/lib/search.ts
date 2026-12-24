/** The API has no text search, so a dashboard search filters one large page of results. */
export const SEARCH_LIMIT = 100;

/** True when every word of the term appears somewhere in the given fields. */
export function matchesSearch(term: string, ...fields: Array<string | null | undefined>): boolean {
  const haystack = fields.filter(Boolean).join(' ').toLowerCase();
  return term
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}
