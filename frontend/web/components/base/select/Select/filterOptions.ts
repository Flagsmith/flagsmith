import { SelectOption, SelectValue } from './types'

// Case-insensitive match on the label, like react-select
export const filterOptions = <V extends SelectValue>(
  options: SelectOption<V>[],
  query: string,
): SelectOption<V>[] => {
  const needle = query.trim().toLowerCase()
  if (!needle) return options
  return options.filter((option) => option.label.toLowerCase().includes(needle))
}
