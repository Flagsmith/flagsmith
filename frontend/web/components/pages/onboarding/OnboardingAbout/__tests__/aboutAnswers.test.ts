import { getAboutTraits } from 'components/pages/onboarding/OnboardingAbout/aboutAnswers'

describe('getAboutTraits', () => {
  it.each`
    role           | goal             | expected
    ${'developer'} | ${'experiments'} | ${{ onboarding_goal: 'experiments', onboarding_role: 'developer' }}
    ${'developer'} | ${null}          | ${{ onboarding_goal: 'skipped', onboarding_role: 'developer' }}
    ${null}        | ${'exploring'}   | ${{ onboarding_goal: 'exploring', onboarding_role: 'skipped' }}
    ${null}        | ${null}          | ${{ onboarding_goal: 'skipped', onboarding_role: 'skipped' }}
  `('$role and $goal: $expected', ({ expected, goal, role }) => {
    expect(getAboutTraits({ goal, role })).toEqual(expected)
  })
})
