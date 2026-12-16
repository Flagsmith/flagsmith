// react-select reports every input change, including blur and selecting a
// value. Only typing, and closing the menu, should change the segments query.
export function searchTermForSelectInput(
  value: string,
  action: string,
): string | undefined {
  if (action === 'input-change' || action === 'menu-close') return value
  return undefined
}
