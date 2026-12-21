export type RovingOrientation = 'horizontal' | 'vertical' | 'both'

const NEXT_KEYS: Record<RovingOrientation, string[]> = {
  both: ['ArrowRight', 'ArrowDown'],
  horizontal: ['ArrowRight'],
  vertical: ['ArrowDown'],
}

const PREVIOUS_KEYS: Record<RovingOrientation, string[]> = {
  both: ['ArrowLeft', 'ArrowUp'],
  horizontal: ['ArrowLeft'],
  vertical: ['ArrowUp'],
}

// Where an arrow, Home or End key moves focus in a group of `count` items,
// wrapping at the ends. Null for any other key, including arrows across the
// group's orientation (Up and Down in a horizontal group).
export const getRovingIndex = (
  key: string,
  index: number,
  count: number,
  orientation: RovingOrientation = 'both',
): number | null => {
  const last = count - 1
  if (NEXT_KEYS[orientation].includes(key)) {
    return index === last ? 0 : index + 1
  }
  if (PREVIOUS_KEYS[orientation].includes(key)) {
    return index === 0 ? last : index - 1
  }
  if (key === 'Home') return 0
  if (key === 'End') return last
  return null
}
