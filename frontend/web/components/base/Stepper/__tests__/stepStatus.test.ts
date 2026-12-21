import { getStepStatus } from 'components/base/Stepper/stepStatus'

describe('getStepStatus', () => {
  it.each`
    index | currentIndex | done         | expected
    ${0}  | ${1}         | ${undefined} | ${'done'}
    ${1}  | ${1}         | ${undefined} | ${'current'}
    ${2}  | ${1}         | ${undefined} | ${'upcoming'}
    ${1}  | ${1}         | ${true}      | ${'current'}
    ${2}  | ${1}         | ${true}      | ${'done'}
    ${0}  | ${1}         | ${false}     | ${'upcoming'}
  `(
    'step $index, current $currentIndex, done $done → $expected',
    ({ currentIndex, done, expected, index }) => {
      expect(getStepStatus(index, currentIndex, done)).toBe(expected)
    },
  )
})
