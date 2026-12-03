import type { CodeHelpKeywords } from 'common/code-help/keywords'
import Constants from 'common/constants'

export default (
  envId: string,
  {
    LIB_NAME,
    LIB_NAME_JAVA,
    TRAIT_NAME,
  }: Pick<CodeHelpKeywords, 'LIB_NAME' | 'LIB_NAME_JAVA' | 'TRAIT_NAME'>,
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

Map<String, Object> traits = new HashMap<String, Object>();
traits.put("${TRAIT_NAME}", 42);

// Identify a user, set their traits and retrieve the flags 
Flags flags = flagsmith.getIdentityFlags("${userId}", traits);
`
