import {
  getOnboardingStep,
  getOnboardingStepIndex,
} from 'components/pages/onboarding/hooks/onboardingStep'

describe('getOnboardingStep', () => {
  it.each`
    aboutAnswered | connected | expected
    ${false}      | ${false}  | ${'about'}
    ${false}      | ${true}   | ${'about'}
    ${true}       | ${false}  | ${'install'}
    ${true}       | ${true}   | ${'flip'}
  `(
    'getOnboardingStep({ aboutAnswered: $aboutAnswered, connected: $connected }) returns $expected',
    ({ aboutAnswered, connected, expected }) => {
      expect(getOnboardingStep({ aboutAnswered, connected })).toBe(expected)
    },
  )
})

describe('getOnboardingStepIndex', () => {
  it.each`
    step         | expected
    ${'about'}   | ${0}
    ${'install'} | ${1}
    ${'flip'}    | ${2}
  `('getOnboardingStepIndex($step) returns $expected', ({ expected, step }) => {
    expect(getOnboardingStepIndex(step)).toBe(expected)
  })
})
