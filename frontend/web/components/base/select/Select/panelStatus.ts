export type PanelStatus = 'loading' | 'empty' | 'no-match' | 'options'

// What the open panel shows instead of, or as well as, the options
export const panelStatus = (
  isLoading: boolean,
  total: number,
  shown: number,
): PanelStatus => {
  if (isLoading) return 'loading'
  if (!total) return 'empty'
  if (!shown) return 'no-match'
  return 'options'
}
