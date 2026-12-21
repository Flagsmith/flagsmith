import { getRovingIndex } from 'common/utils/rovingIndex'

describe('getRovingIndex', () => {
  it.each`
    key             | index | expected
    ${'ArrowRight'} | ${0}  | ${1}
    ${'ArrowDown'}  | ${2}  | ${0}
    ${'ArrowLeft'}  | ${0}  | ${2}
    ${'ArrowUp'}    | ${1}  | ${0}
    ${'Home'}       | ${2}  | ${0}
    ${'End'}        | ${0}  | ${2}
    ${'Tab'}        | ${1}  | ${null}
  `('$key from $index of 3 → $expected', ({ expected, index, key }) => {
    expect(getRovingIndex(key, index, 3)).toBe(expected)
  })

  it.each`
    orientation     | key             | expected
    ${'horizontal'} | ${'ArrowRight'} | ${2}
    ${'horizontal'} | ${'ArrowLeft'}  | ${0}
    ${'horizontal'} | ${'ArrowDown'}  | ${null}
    ${'horizontal'} | ${'ArrowUp'}    | ${null}
    ${'vertical'}   | ${'ArrowDown'}  | ${2}
    ${'vertical'}   | ${'ArrowUp'}    | ${0}
    ${'vertical'}   | ${'ArrowRight'} | ${null}
    ${'vertical'}   | ${'ArrowLeft'}  | ${null}
    ${'horizontal'} | ${'Home'}       | ${0}
    ${'vertical'}   | ${'End'}        | ${2}
  `(
    '$orientation: $key from 1 of 3 → $expected',
    ({ expected, key, orientation }) => {
      expect(getRovingIndex(key, 1, 3, orientation)).toBe(expected)
    },
  )
})
