import { getRovingIndex } from 'components/connect/rovingIndex'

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
})
