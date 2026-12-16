import { searchTermForSelectInput } from 'components/segmentSelectSearch'

describe('searchTermForSelectInput', () => {
  it('sends the typed text to the segments query', () => {
    expect(searchTermForSelectInput('beta', 'input-change')).toBe('beta')
  })

  it('clears the query when the menu closes', () => {
    expect(searchTermForSelectInput('', 'menu-close')).toBe('')
  })

  it('ignores blur and selection so they do not cancel the current search', () => {
    expect(searchTermForSelectInput('', 'input-blur')).toBeUndefined()
    expect(searchTermForSelectInput('', 'set-value')).toBeUndefined()
  })
})
