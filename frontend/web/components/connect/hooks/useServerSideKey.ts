import { useEffect, useState } from 'react'
import {
  useCreateServersideEnvironmentKeysMutation,
  useGetServersideEnvironmentKeysQuery,
} from 'common/services/useServersideEnvironmentKey'

export type ServerSideKey = {
  // Null until one is loaded, or when it can't be had (no permission).
  key: string | null
  loading: boolean
  // Call when a server-side SDK is picked; nothing is fetched before that.
  request: () => void
}

const KEY_NAME = 'Server-side key'

// A server-side SDK needs a server-side key, not the client environment key.
// With `create`, a new environment gets one the first time it's needed.
export const useServerSideKey = (
  environmentKey: string,
  { create }: { create: boolean },
): ServerSideKey => {
  const [wanted, setWanted] = useState(false)
  const keys = useGetServersideEnvironmentKeysQuery(
    { environmentId: environmentKey },
    { skip: !wanted || !environmentKey },
  )
  const [createKey, created] = useCreateServersideEnvironmentKeysMutation()
  const none = keys.isSuccess && !keys.data?.length
  const shouldCreate =
    create && none && created.isUninitialized && !!environmentKey

  useEffect(() => {
    if (!shouldCreate) return
    createKey({ data: { name: KEY_NAME }, environmentId: environmentKey })
  }, [shouldCreate, createKey, environmentKey])

  return {
    key: keys.data?.[0]?.key ?? null,
    loading: wanted && (keys.isLoading || created.isLoading || shouldCreate),
    request: () => setWanted(true),
  }
}
