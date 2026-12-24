import { useEffect, useState } from 'react'
import { useHasPermission } from 'common/providers/Permission'
import { EnvironmentPermission } from 'common/types/permissions.types'
import {
  useCreateServersideEnvironmentKeysMutation,
  useGetServersideEnvironmentKeysQuery,
} from 'common/services/useServersideEnvironmentKey'

export type ServerSideKey = {
  // Null until one is loaded, or when it can't be had.
  key: string | null
  loading: boolean
  // Loaded, and there is no key to show: none yet, no permission, or an error.
  missing: boolean
  // Only environment admins can list or create server-side keys.
  canCreate: boolean
  create: () => void
  creating: boolean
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
  const admin = useHasPermission({
    id: environmentKey,
    level: 'environment',
    permission: EnvironmentPermission.ADMIN,
  })
  const canCreate = admin.permission
  const keys = useGetServersideEnvironmentKeysQuery(
    { environmentId: environmentKey },
    { skip: !wanted || !environmentKey || !canCreate },
  )
  const [createKey, created] = useCreateServersideEnvironmentKeysMutation()
  const none = keys.isSuccess && !keys.data?.length
  const shouldCreate =
    create && none && created.isUninitialized && !!environmentKey

  const createNow = () =>
    createKey({ data: { name: KEY_NAME }, environmentId: environmentKey })

  useEffect(() => {
    if (!shouldCreate) return
    createKey({ data: { name: KEY_NAME }, environmentId: environmentKey })
  }, [shouldCreate, createKey, environmentKey])

  const loading =
    wanted &&
    (admin.isLoading || keys.isFetching || created.isLoading || shouldCreate)
  const key = keys.data?.[0]?.key ?? null

  return {
    canCreate,
    create: createNow,
    creating: created.isLoading,
    key,
    loading,
    missing: wanted && !loading && !key,
    request: () => setWanted(true),
  }
}
