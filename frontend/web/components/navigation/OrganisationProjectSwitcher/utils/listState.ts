export type ListState = 'loading' | 'error' | 'empty' | 'no-results' | 'items'

type Named = { name: string }

export const filterByName = <T extends Named>(
  items: T[] | undefined,
  search: string,
): T[] => {
  const query = search.trim().toLowerCase()
  return (items ?? []).filter((item) => item.name.toLowerCase().includes(query))
}

// Loading and errors win over what the list holds, so a failed request never
// reads as an empty list
export const listState = ({
  isError,
  isLoading,
  itemCount,
  matchCount,
}: {
  isLoading?: boolean
  isError?: boolean
  itemCount: number
  matchCount: number
}): ListState => {
  if (isLoading) return 'loading'
  if (isError) return 'error'
  if (!itemCount) return 'empty'
  if (!matchCount) return 'no-results'
  return 'items'
}
