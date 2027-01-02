import { Res, SdkFlag } from 'common/types/responses'

// Each feature by name, with whether it is on and its value
export const flagsByName = (flags: SdkFlag[]) =>
  Object.fromEntries(
    flags.map(({ enabled, feature, feature_state_value }) => [
      feature.name,
      { enabled, value: feature_state_value },
    ]),
  )

export const identityResult = ({ flags, traits }: Res['sdkIdentity']) => ({
  features: flagsByName(flags),
  traits: Object.fromEntries(
    traits.map(({ trait_key, trait_value }) => [trait_key, trait_value]),
  ),
})
