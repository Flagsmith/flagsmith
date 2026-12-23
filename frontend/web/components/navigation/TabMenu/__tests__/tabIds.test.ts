import {
  getTabId,
  getTabPanelId,
  toTabParam,
} from 'components/navigation/TabMenu/tabIds'

describe('toTabParam', () => {
  it.each([
    ['Value', 'value'],
    ['Segment Overrides', 'segment-overrides'],
    ['SDK Settings', 'sdk-settings'],
    ['a  b', 'a--b'],
  ])('%s becomes %s', (label, expected) => {
    expect(toTabParam(label)).toBe(expected)
  })
})

describe('getTabId', () => {
  it.each([
    ['tabs', 0, undefined, 'tabs-tab-0'],
    ['tabs', 2, undefined, 'tabs-tab-2'],
    ['tabs', 1, '', 'tabs-tab-1'],
    ['tabs', 1, 'custom', 'custom'],
  ])('%s, %i, %p gives %s', (baseId, index, id, expected) => {
    expect(getTabId(baseId, index, id)).toBe(expected)
  })
})

describe('getTabPanelId', () => {
  it.each([
    ['tabs-tab-0', 'tabs-tab-0-panel'],
    ['custom', 'custom-panel'],
  ])('%s gives %s', (tabId, expected) => {
    expect(getTabPanelId(tabId)).toBe(expected)
  })
})
