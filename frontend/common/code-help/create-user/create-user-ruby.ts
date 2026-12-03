import type { CodeHelpKeywords } from 'common/code-help/keywords'
import Constants from 'common/constants'

export default (
  envId: string,
  {
    FEATURE_NAME,
    FEATURE_NAME_ALT,
    USER_ID,
  }: Pick<CodeHelpKeywords, 'FEATURE_NAME' | 'FEATURE_NAME_ALT' | 'USER_ID'>,
  userId?: string,
) => `require "flagsmith"

$flagsmith = Flagsmith::Client.new(
    environment_key="${envId}"${
  Constants.isCustomFlagsmithUrl()
    ? `,\n    api_url="${Constants.getFlagsmithSDKUrl()}"\n`
    : ''
})

// Identify the user
$flags = $flagsmith.get_identity_flags('${userId || USER_ID}')

// get the state / value of the user's flags
$is_enabled = $flags.is_feature_enabled('${FEATURE_NAME}')
$feature_value = $flags.get_feature_value('${FEATURE_NAME_ALT}')
`
