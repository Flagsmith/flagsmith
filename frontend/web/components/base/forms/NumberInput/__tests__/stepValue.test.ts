import {
  clampValue,
  parseValue,
  stepValue,
} from 'components/base/forms/NumberInput/stepValue'

describe('clampValue', () => {
  it.each`
    value | min          | max          | expected
    ${5}  | ${1}         | ${10}        | ${5}
    ${0}  | ${1}         | ${10}        | ${1}
    ${11} | ${1}         | ${10}        | ${10}
    ${-3} | ${undefined} | ${undefined} | ${-3}
  `('keeps $value within $min and $max', ({ expected, max, min, value }) => {
    expect(clampValue(value, min, max)).toBe(expected)
  })
})

describe('stepValue', () => {
  it.each`
    value | direction | step  | min  | max    | expected
    ${3}  | ${1}      | ${1}  | ${1} | ${10}  | ${4}
    ${3}  | ${-1}     | ${1}  | ${1} | ${10}  | ${2}
    ${1}  | ${-1}     | ${1}  | ${1} | ${10}  | ${1}
    ${95} | ${1}      | ${10} | ${1} | ${100} | ${100}
  `(
    'moves $value by $step in direction $direction',
    ({ direction, expected, max, min, step, value }) => {
      expect(stepValue(value, direction, step, min, max)).toBe(expected)
    },
  )
})

describe('parseValue', () => {
  it.each`
    text     | min          | max   | expected
    ${'7'}   | ${1}         | ${10} | ${7}
    ${''}    | ${1}         | ${10} | ${1}
    ${'abc'} | ${undefined} | ${10} | ${0}
    ${'40'}  | ${1}         | ${10} | ${10}
  `('reads "$text" as $expected', ({ expected, max, min, text }) => {
    expect(parseValue(text, min, max)).toBe(expected)
  })
})
