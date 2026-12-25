export type OptionClick = 'ignore' | 'close' | 'change'

// A disabled option does nothing; the chosen one only closes the list
export const optionClick = (
  disabled: boolean,
  isSelected: boolean,
): OptionClick => {
  if (disabled) return 'ignore'
  return isSelected ? 'close' : 'change'
}
