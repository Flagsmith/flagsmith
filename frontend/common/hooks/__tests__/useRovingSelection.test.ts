import {
  getRovingTabStop,
  getRovingTarget,
  useRovingSelection,
} from 'common/hooks/useRovingSelection'

// The hook only calls useRef, so with that mocked it runs as a function
jest.mock('react', () => ({
  useRef: <T>(initial: T) => ({ current: initial }),
}))

const IDS = ['a', 'b', 'c']

const keyEvent = (key: string) => {
  const preventDefault = jest.fn()
  return { event: { key, preventDefault }, preventDefault }
}

describe('getRovingTabStop', () => {
  it.each`
    selectedId | expected
    ${'b'}     | ${'b'}
    ${null}    | ${'a'}
    ${'z'}     | ${'a'}
  `('selected $selectedId → $expected', ({ expected, selectedId }) => {
    expect(getRovingTabStop(IDS, selectedId)).toBe(expected)
  })

  it('is undefined for an empty group', () => {
    expect(getRovingTabStop([], null)).toBeUndefined()
  })
})

describe('getRovingTarget', () => {
  it.each`
    id     | key             | orientation     | expected
    ${'a'} | ${'ArrowRight'} | ${'both'}       | ${'b'}
    ${'c'} | ${'ArrowDown'}  | ${'both'}       | ${'a'}
    ${'a'} | ${'ArrowLeft'}  | ${'horizontal'} | ${'c'}
    ${'a'} | ${'ArrowDown'}  | ${'horizontal'} | ${null}
    ${'b'} | ${'ArrowRight'} | ${'vertical'}   | ${null}
    ${'b'} | ${'End'}        | ${'vertical'}   | ${'c'}
    ${'z'} | ${'ArrowRight'} | ${'both'}       | ${null}
    ${'a'} | ${'Tab'}        | ${'both'}       | ${null}
  `(
    '$key from $id ($orientation) → $expected',
    ({ expected, id, key, orientation }) => {
      expect(getRovingTarget(IDS, id, key, orientation)).toBe(expected)
    },
  )
})

describe('useRovingSelection', () => {
  const useSetup = (selectionFollowsFocus?: boolean) => {
    const onSelect = jest.fn()
    const { getItemProps } = useRovingSelection({
      ids: IDS,
      onSelect,
      selectedId: 'a',
      selectionFollowsFocus,
    })
    const focus = jest.fn()
    getItemProps('b').ref({ focus })
    return { focus, getItemProps, onSelect }
  }

  it.each`
    id     | expected
    ${'a'} | ${0}
    ${'b'} | ${-1}
  `('gives $id a tabIndex of $expected', ({ expected, id }) => {
    expect(useSetup().getItemProps(id).tabIndex).toBe(expected)
  })

  it('selects and focuses the next item on an arrow key', () => {
    const { focus, getItemProps, onSelect } = useSetup()
    const { event, preventDefault } = keyEvent('ArrowRight')

    getItemProps('a').onKeyDown(event)

    expect(preventDefault).toHaveBeenCalled()
    expect(onSelect).toHaveBeenCalledWith('b')
    expect(focus).toHaveBeenCalled()
  })

  it('only moves focus when selection does not follow focus', () => {
    const { focus, getItemProps, onSelect } = useSetup(false)

    getItemProps('a').onKeyDown(keyEvent('ArrowRight').event)

    expect(onSelect).not.toHaveBeenCalled()
    expect(focus).toHaveBeenCalled()
  })

  it.each([' ', 'Enter'])('selects the focused item on %p', (key) => {
    const { getItemProps, onSelect } = useSetup(false)

    getItemProps('c').onKeyDown(keyEvent(key).event)

    expect(onSelect).toHaveBeenCalledWith('c')
  })

  it('ignores keys that do not move', () => {
    const { getItemProps, onSelect } = useSetup()
    const { event, preventDefault } = keyEvent('Tab')

    getItemProps('a').onKeyDown(event)

    expect(preventDefault).not.toHaveBeenCalled()
    expect(onSelect).not.toHaveBeenCalled()
  })
})
