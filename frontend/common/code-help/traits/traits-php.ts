import type { CodeHelpKeywords } from 'common/code-help/keywords'
import Constants from 'common/constants'
export default (
  envId: string,
  { TRAIT_NAME }: Pick<CodeHelpKeywords, 'TRAIT_NAME'>,
  userId?: string,
) => `use Flagsmith\\Flagsmith;

$flagsmith = new Flagsmith('${envId}'${
  Constants.isCustomFlagsmithUrl()
    ? `,\n  '${Constants.getFlagsmithSDKUrl()}'\n`
    : ''
});

$traits = (object) [ '${TRAIT_NAME}' => 42 ];

// Identify a user, set their traits and retrieve the flags
$flags = $flagsmith->getIdentityFlags("${userId}", $traits);
`
