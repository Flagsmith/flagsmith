import {
  entryIndex,
  nextListIndex,
  tabStopIndex,
} from 'components/base/List/listFocus'

describe('nextListIndex', () => {
  it.each`
    key            | index | count | expected
    ${'ArrowDown'} | ${0}  | ${3}  | ${1}
    ${'ArrowDown'} | ${2}  | ${3}  | ${0}
    ${'ArrowUp'}   | ${1}  | ${3}  | ${0}
    ${'ArrowUp'}   | ${0}  | ${3}  | ${2}
    ${'ArrowUp'}   | ${-1} | ${3}  | ${2}
    ${'Home'}      | ${2}  | ${3}  | ${0}
    ${'End'}       | ${0}  | ${3}  | ${2}
    ${'Tab'}       | ${0}  | ${3}  | ${null}
    ${'ArrowDown'} | ${-1} | ${0}  | ${null}
    ${'End'}       | ${-1} | ${0}  | ${null}
  `(
    '$key from $index of $count: $expected',
    ({ count, expected, index, key }) => {
      expect(nextListIndex(key, index, count)).toBe(expected)
    },
  )
})

describe('tabStopIndex', () => {
  it.each`
    focused | chosen | expected
    ${2}    | ${1}   | ${2}
    ${-1}   | ${1}   | ${1}
    ${-1}   | ${-1}  | ${0}
  `(
    'focused $focused, chosen $chosen: $expected',
    ({ chosen, expected, focused }) => {
      expect(tabStopIndex(focused, chosen)).toBe(expected)
    },
  )
})

describe('entryIndex', () => {
  it.each`
    key            | tabStop | count | expected
    ${'ArrowDown'} | ${1}    | ${3}  | ${1}
    ${'ArrowDown'} | ${-1}   | ${3}  | ${0}
    ${'ArrowUp'}   | ${1}    | ${3}  | ${2}
    ${'Enter'}     | ${1}    | ${3}  | ${null}
    ${'ArrowDown'} | ${-1}   | ${0}  | ${null}
  `(
    '$key with Tab stop $tabStop of $count: $expected',
    ({ count, expected, key, tabStop }) => {
      expect(entryIndex(key, tabStop, count)).toBe(expected)
    },
  )
})
