import {
  getCompletedSteps,
  getOnboardingStep,
  getOnboardingStepIndex,
} from 'components/pages/onboarding/onboardingStep'

describe('getOnboardingStep', () => {
  it.each`
    aboutAnswered | connection     | expected
    ${false}      | ${'checking'}  | ${'about'}
    ${false}      | ${'connected'} | ${'about'}
    ${true}       | ${'checking'}  | ${null}
    ${true}       | ${'error'}     | ${null}
    ${true}       | ${'listening'} | ${'install'}
    ${true}       | ${'connected'} | ${'flip'}
  `(
    'answered $aboutAnswered, $connection: $expected',
    ({ aboutAnswered, connection, expected }) => {
      expect(getOnboardingStep({ aboutAnswered, connection })).toBe(expected)
    },
  )
})

describe('getOnboardingStepIndex', () => {
  it.each`
    step         | expected
    ${'about'}   | ${0}
    ${'install'} | ${1}
    ${'flip'}    | ${2}
  `('$step: $expected', ({ expected, step }) => {
    expect(getOnboardingStepIndex(step)).toBe(expected)
  })
})

describe('getCompletedSteps', () => {
  it.each`
    currentIndex | expected
    ${0}         | ${[]}
    ${1}         | ${[0]}
    ${2}         | ${[0, 1]}
  `('$currentIndex: $expected', ({ currentIndex, expected }) => {
    expect([...getCompletedSteps(currentIndex)]).toEqual(expected)
  })
})
