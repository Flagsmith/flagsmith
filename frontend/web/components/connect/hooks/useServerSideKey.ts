import { useCallback, useState } from 'react'
import { useHasPermission } from 'common/providers/Permission'
import { EnvironmentPermission } from 'common/types/permissions.types'
import { useGetPermissionQuery } from 'common/services/usePermission'
import {
  useCreateServersideEnvironmentKeysMutation,
  useGetServersideEnvironmentKeysQuery,
} from 'common/services/useServersideEnvironmentKey'
import {
  getLoadedServerKey,
  getServerKeyStatus,
  getVisibleServerKey,
  ServerKeyStatus,
} from 'components/connect/serverKeyStatus'

export type ServerSideKey = {
  key: string | null
  status: ServerKeyStatus
  // Only environment admins can list or create server-side keys.
  canCreate: boolean
  create: () => void
  retry: () => void
  // Call when a server-side SDK is picked; nothing is fetched before that.
  request: () => void
}

const KEY_NAME = 'Server-side key'

// A server-side SDK needs a server-side key, not the client environment key.
// Nothing is created without the user asking: admins get Create key.
export const useServerSideKey = (environmentKey: string): ServerSideKey => {
  const [wanted, setWanted] = useState(false)
  // Nothing is fetched until a server-side SDK is picked.
  const admin = useHasPermission({
    id: wanted ? environmentKey : '',
    level: 'environment',
    permission: EnvironmentPermission.ADMIN,
  })
  // Same cached request as above; read for its error and to retry it.
  const permissionCheck = useGetPermissionQuery(
    { id: environmentKey, level: 'environment' },
    { skip: !wanted || !environmentKey },
  )
  const canCreate = admin.permission
  const keys = useGetServersideEnvironmentKeysQuery(
    { environmentId: environmentKey },
    { skip: !wanted || !environmentKey || !canCreate },
  )
  const [createKey, created] = useCreateServersideEnvironmentKeysMutation()
  const create = useCallback(() => {
    createKey({ data: { name: KEY_NAME }, environmentId: environmentKey })
  }, [createKey, environmentKey])

  const loadedKey = getLoadedServerKey(canCreate, keys.data)
  const status = getServerKeyStatus({
    // No environment yet means setup is still creating it.
    checkingPermission: !environmentKey || admin.isLoading,
    createFailed: created.isError,
    creating: created.isLoading,
    key: loadedKey,
    listFailed: keys.isError,
    listing: keys.isFetching,
    permissionFailed: permissionCheck.isError && !canCreate,
    wanted,
  })

  return {
    canCreate,
    create,
    key: getVisibleServerKey(status, loadedKey),
    request: () => setWanted(true),
    retry: () => {
      if (permissionCheck.isError) {
        permissionCheck.refetch()
        return
      }
      // After a failed create, check the list first: the key may exist anyway.
      // An empty list then creates it again.
      if (created.isError) created.reset()
      // A skipped list has never run, and RTK throws on its refetch.
      if (!keys.isUninitialized) keys.refetch()
    },
    status,
  }
}
