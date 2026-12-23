// The value a tab writes to its `urlParam`, e.g. "Segment Overrides" becomes
// "segment-overrides".
export const toTabParam = (label: string) =>
  label.toLowerCase().replace(/ /g, '-')

// A tab keeps the id its TabItem passes, so existing selectors still match.
export const getTabId = (baseId: string, index: number, id?: string) =>
  id || `${baseId}-tab-${index}`

export const getTabPanelId = (tabId: string) => `${tabId}-panel`
