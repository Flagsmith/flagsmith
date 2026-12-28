import {
  clampProgress,
  getFilledSegments,
  toPercent,
  toSegmentCount,
} from 'components/base/ProgressBar/progressValue'

describe('clampProgress', () => {
  it.each`
    value       | expected
    ${0.4}      | ${0.4}
    ${-1}       | ${0}
    ${2}        | ${1}
    ${NaN}      | ${0}
    ${Infinity} | ${0}
  `('$value → $expected', ({ expected, value }) => {
    expect(clampProgress(value)).toBe(expected)
  })
})

describe('getFilledSegments', () => {
  it.each`
    value    | segments | expected
    ${0}     | ${3}     | ${0}
    ${1 / 3} | ${3}     | ${1}
    ${2 / 3} | ${3}     | ${2}
    ${1}     | ${3}     | ${3}
    ${0.25}  | ${4}     | ${1}
    ${1.5}   | ${4}     | ${4}
  `('$value of $segments → $expected', ({ expected, segments, value }) => {
    expect(getFilledSegments(value, segments)).toBe(expected)
  })
})

describe('toPercent', () => {
  it.each`
    value    | expected
    ${0.25}  | ${25}
    ${1 / 3} | ${33}
    ${-0.5}  | ${0}
  `('$value → $expected', ({ expected, value }) => {
    expect(toPercent(value)).toBe(expected)
  })
})

describe('toSegmentCount', () => {
  it.each`
    segments     | expected
    ${3}         | ${3}
    ${2.7}       | ${2}
    ${0}         | ${0}
    ${-2}        | ${0}
    ${NaN}       | ${0}
    ${Infinity}  | ${0}
    ${undefined} | ${0}
  `('$segments → $expected', ({ expected, segments }) => {
    expect(toSegmentCount(segments)).toBe(expected)
  })
})
