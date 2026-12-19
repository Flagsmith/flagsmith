import { xAxisIntervalFor } from 'components/charts/xAxisIntervalFor'

describe('xAxisIntervalFor', () => {
  it.each`
    points | expected
    ${0}   | ${0}
    ${12}  | ${0}
    ${13}  | ${1}
    ${30}  | ${2}
    ${90}  | ${7}
  `('thins $points points to every $expected', ({ expected, points }) => {
    expect(xAxisIntervalFor(points)).toBe(expected)
  })
})
