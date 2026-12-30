import { getStepStatus } from 'components/base/WizardStepper/wizardStepStatus'

describe('getStepStatus', () => {
  it.each`
    index | currentStep | completed    | expected
    ${0}  | ${0}        | ${[]}        | ${'active'}
    ${1}  | ${0}        | ${[]}        | ${'upcoming'}
    ${0}  | ${1}        | ${[0]}       | ${'done'}
    ${1}  | ${1}        | ${[0, 1]}    | ${'active'}
    ${2}  | ${0}        | ${[0, 1, 2]} | ${'done'}
    ${0}  | ${1}        | ${[]}        | ${'upcoming'}
  `(
    'step $index, current $currentStep, completed $completed → $expected',
    ({ completed, currentStep, expected, index }) => {
      expect(getStepStatus(index, currentStep, new Set(completed))).toBe(
        expected,
      )
    },
  )
})
