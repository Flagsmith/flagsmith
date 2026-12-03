import type { CodeHelpKeywords } from 'common/code-help/keywords'
export default (
  envId: string,
  {
    FEATURE_NAME,
    FEATURE_NAME_ALT,
    USER_ID,
  }: Pick<CodeHelpKeywords, 'FEATURE_NAME' | 'FEATURE_NAME_ALT' | 'USER_ID'>,
  userId?: string,
) => `// The method below triggers a network request
flags, _ := client.GetIdentityFlags("${userId || USER_ID}", nil)

isEnabled, _ := flags.IsFeatureEnabled("${FEATURE_NAME}")
featureValue, _ := flags.GetFeatureValue("${FEATURE_NAME_ALT}")
`
