import { flagsByName, identityResult } from 'components/TryIt/tryItResult'
import { SdkFlag } from 'common/types/responses'

const flag = (
  name: string,
  enabled: boolean,
  feature_state_value: SdkFlag['feature_state_value'],
): SdkFlag => ({ enabled, feature: { name }, feature_state_value })

describe('flagsByName', () => {
  it.each`
    flags                                           | expected
    ${[]}                                           | ${{}}
    ${[flag('a', true, 'x')]}                       | ${{ a: { enabled: true, value: 'x' } }}
    ${[flag('a', false, null), flag('b', true, 3)]} | ${{ a: { enabled: false, value: null }, b: { enabled: true, value: 3 } }}
  `('maps $flags.length flags by name', ({ expected, flags }) => {
    expect(flagsByName(flags)).toEqual(expected)
  })
})

describe('identityResult', () => {
  it('groups features and traits by name', () => {
    expect(
      identityResult({
        flags: [flag('a', true, 'x')],
        traits: [
          { trait_key: 'plan', trait_value: 'pro' },
          { trait_key: 'age', trait_value: 30 },
        ],
      }),
    ).toEqual({
      features: { a: { enabled: true, value: 'x' } },
      traits: { age: 30, plan: 'pro' },
    })
  })

  it('returns empty groups for an identity with nothing set', () => {
    expect(identityResult({ flags: [], traits: [] })).toEqual({
      features: {},
      traits: {},
    })
  })
})
