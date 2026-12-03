import type { CodeHelpKeywords } from 'common/code-help/keywords'
import Constants from 'common/constants'

export default (
  envId: string,
  { USER_ID }: Pick<CodeHelpKeywords, 'USER_ID'>,
  userId?: string,
) => {
  const url = new URL('identities/', Constants.getFlagsmithSDKUrl())
  url.searchParams.append('identifier', userId || USER_ID)

  return `// Identify/create user

curl -i '${url}' \\
     -H 'X-Environment-Key: ${envId}'`
}
