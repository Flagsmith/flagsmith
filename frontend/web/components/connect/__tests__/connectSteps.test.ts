import { getConnectSteps } from 'components/connect/connectSteps'
import { SDK_LANGS } from 'components/connect/sdkLangs'

// The logos pull in Utils and its Flux stores, which Jest can't load.
jest.mock('components/connect/logos', () => ({}))

const langNamed = (label: string) =>
  SDK_LANGS.filter((lang) => lang.label === label)

describe('getConnectSteps', () => {
  it.each`
    label       | steps
    ${'React'}  | ${['Install the SDK', 'Wire it in & take instant control of what users see']}
    ${'Python'} | ${['Install the SDK', 'Wire it in & take instant control of what users see']}
    ${'curl'}   | ${['Request your flags']}
  `('$label → $steps', ({ label, steps }) => {
    expect(
      langNamed(label).flatMap((lang) =>
        getConnectSteps(lang).map(({ title }) => title),
      ),
    ).toEqual(steps)
  })
})
