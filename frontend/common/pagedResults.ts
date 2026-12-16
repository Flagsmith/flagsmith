export type PagedQueryArgs = {
  page?: number
  q?: string
}

// `data` on an RTK query can still be the previous argument while a new search
// is in flight. Only the response for the page and search currently requested
// may be shown.
export function isCurrentPage(
  args: PagedQueryArgs | undefined,
  page: number,
  q: string,
): boolean {
  if (!args) return false
  return (args.page ?? 1) === page && (args.q ?? '') === q
}

export function mergePagedResults<T extends { results: unknown[] }>(
  previous: T | null,
  next: T,
  page: number,
): T {
  if (page <= 1 || !previous?.results.length) return next
  return {
    ...next,
    results: [...previous.results, ...next.results],
  }
}
