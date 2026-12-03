import type { CodeHelpKeywords } from 'common/code-help/keywords'
import Constants from 'common/constants'

export default (
  envId: string,
  { TRAIT_NAME }: Pick<CodeHelpKeywords, 'TRAIT_NAME'>,
  userId?: string,
) => `from flagsmith import Flagsmith

flagsmith = Flagsmith(environment_key="${envId}"${
  Constants.isCustomFlagsmithUrl()
    ? `, api_url="${Constants.getFlagsmithSDKUrl()}"`
    : ''
})

traits = {"${TRAIT_NAME}": 42}

# Identify a user, set their traits and retrieve the flags
identity_flags = flagsmith.get_identity_flags(identifier="${userId}", traits=traits)
`
