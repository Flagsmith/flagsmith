import { SdkKeyType } from './sdkLangs'

// Never the client key in a server SDK: the SDK rejects it, which looks like a
// broken setup.
export const SERVER_KEY_PLACEHOLDER = '<YOUR_SERVER_SIDE_KEY>'

type SnippetKeyArgs = {
  keyType: SdkKeyType
  environmentKey: string
}

export const getSnippetKey = ({
  environmentKey,
  keyType,
}: SnippetKeyArgs): string =>
  keyType === 'client' ? environmentKey : SERVER_KEY_PLACEHOLDER
