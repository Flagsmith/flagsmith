import { useCallback, useEffect, useState } from 'react'
import { useHasPermission } from 'common/providers/Permission'
import { EnvironmentPermission } from 'common/types/permissions.types'
import {
  useCreateServersideEnvironmentKeysMutation,
  useGetServersideEnvironmentKeysQuery,
} from 'common/services/useServersideEnvironmentKey'
import {
  getServerKeyStatus,
  ServerKeyStatus,
  shouldAutoCreate,
} from 'components/connect/serverKeyStatus'

export type ServerSideKey = {
  key: string | null
  status: ServerKeyStatus
  // Only environment admins can list or create server-side keys.
  canCreate: boolean
  create: () => void
  creating: boolean
  retry: () => void
  // Call when a server-side SDK is picked; nothing is fetched before that.
  request: () => void
}

const KEY_NAME = 'Server-side key'

// A server-side SDK needs a server-side key, not the client environment key.
// A new environment gets one the first time it's needed.
export const useServerSideKey = (environmentKey: string): ServerSideKey => {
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
  const autoCreate = shouldAutoCreate({
    createTried: !created.isUninitialized,
    listEmpty: keys.isSuccess && !keys.data?.length,
  })

  const create = useCallback(() => {
    createKey({ data: { name: KEY_NAME }, environmentId: environmentKey })
  }, [createKey, environmentKey])

  useEffect(() => {
    if (autoCreate) create()
  }, [autoCreate, create])

  const key = keys.data?.[0]?.key ?? null
  const status = getServerKeyStatus({
    autoCreating: autoCreate,
    checkingPermission: admin.isLoading,
    createFailed: created.isError,
    creating: created.isLoading,
    key,
    listFailed: keys.isError,
    listing: keys.isFetching,
    wanted,
  })

  return {
    canCreate,
    create,
    creating: created.isLoading,
    key,
    request: () => setWanted(true),
    retry: keys.isError ? keys.refetch : create,
    status,
  }
}
