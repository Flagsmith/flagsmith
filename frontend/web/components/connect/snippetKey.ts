import { SdkKeyType } from './sdkLangs'

// Never the client key in a server SDK: the SDK rejects it, which looks like a
// broken setup.
export const SERVER_KEY_PLACEHOLDER = '<YOUR_SERVER_SIDE_KEY>'

type SnippetKeyArgs = {
  keyType: SdkKeyType
  environmentKey: string
  // Undefined when the caller has no server-side key to offer.
  serverKey?: string | null
}

export const getSnippetKey = ({
  environmentKey,
  keyType,
  serverKey,
}: SnippetKeyArgs): string => {
  if (keyType === 'client') return environmentKey
  return serverKey || SERVER_KEY_PLACEHOLDER
}
