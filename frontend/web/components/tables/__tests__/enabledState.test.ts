import {
  fromEnabledState,
  toEnabledState,
} from 'components/tables/enabledState'

describe('enabledState', () => {
  it.each`
    enabled      | state
    ${true}      | ${'enabled'}
    ${false}     | ${'disabled'}
    ${null}      | ${'any'}
    ${undefined} | ${'any'}
  `('$enabled reads as $state', ({ enabled, state }) => {
    expect(toEnabledState(enabled)).toBe(state)
  })

  it.each`
    state         | enabled
    ${'enabled'}  | ${true}
    ${'disabled'} | ${false}
    ${'any'}      | ${null}
  `('$state stores $enabled', ({ enabled, state }) => {
    expect(fromEnabledState(state)).toBe(enabled)
  })
})
