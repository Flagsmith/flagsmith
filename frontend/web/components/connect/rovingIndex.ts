// Where an arrow, Home or End key moves focus in a group of `count` items,
// wrapping at the ends. Null for any other key.
export const getRovingIndex = (
  key: string,
  index: number,
  count: number,
): number | null => {
  const last = count - 1
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return index === last ? 0 : index + 1
    case 'ArrowLeft':
    case 'ArrowUp':
      return index === 0 ? last : index - 1
    case 'Home':
      return 0
    case 'End':
      return last
    default:
      return null
  }
}
