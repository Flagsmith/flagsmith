import type { CodeHelpKeywords } from 'common/code-help/keywords'
import Constants from 'common/constants'

export default (
  envId: string,
  {
    FEATURE_NAME,
    FEATURE_NAME_ALT,
    LIB_NAME,
    LIB_NAME_JAVA,
    USER_ID,
  }: Pick<
    CodeHelpKeywords,
    | 'FEATURE_NAME'
    | 'FEATURE_NAME_ALT'
    | 'LIB_NAME'
    | 'LIB_NAME_JAVA'
    | 'USER_ID'
  >,
  userId?: string,
) => `${LIB_NAME_JAVA} ${LIB_NAME} = ${LIB_NAME_JAVA}
    .newBuilder()
    .setApiKey("${envId}")${
  Constants.isCustomFlagsmithUrl()
    ? `\n    .withConfiguration(FlagsmithConfig.builder()
        .baseUri("${Constants.getFlagsmithSDKUrl()}")
        .build())`
    : ''
}
    .build();

// Identify the user
Flags flags = flagsmith.getIdentityFlags("${userId || USER_ID}");

// get the state / value of the user's flags
Boolean isEnabled = flags.isFeatureEnabled("${FEATURE_NAME}");
Object featureValue = flags.getFeatureValue("${FEATURE_NAME_ALT}");
`
