import { optionClick } from 'components/base/select/Select/optionClick'

describe('optionClick', () => {
  it.each`
    disabled | isSelected | expected
    ${true}  | ${false}   | ${'ignore'}
    ${true}  | ${true}    | ${'ignore'}
    ${false} | ${true}    | ${'close'}
    ${false} | ${false}   | ${'change'}
  `(
    'disabled $disabled, selected $isSelected: $expected',
    ({ disabled, expected, isSelected }) => {
      expect(optionClick(disabled, isSelected)).toBe(expected)
    },
  )
})
