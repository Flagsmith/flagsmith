import { ConnectCheck, EdgeKey } from './dependencyDraft'

export type PendingExplorerCreate = {
  fromId?: number
  reconnectKey?: EdgeKey
}

export type AfterCreatePlan =
  | { kind: 'place' }
  | { kind: 'add'; featureId: number; prerequisiteId: number }
  | { kind: 'reconnect'; key: EdgeKey; prerequisiteId: number }
  | { kind: 'refused'; message: string }

// Creating a flag is a real project write. The relationship is only a local
// draft, and only when the user started the create from a connection gesture.
export const planAfterCreatedFeature = (
  createdId: number,
  pending: PendingExplorerCreate | null,
  isEditing: boolean,
  canConnect: (featureId: number, prerequisiteId: number) => ConnectCheck,
  canReconnect: (key: EdgeKey, prerequisiteId: number) => ConnectCheck,
): AfterCreatePlan => {
  if (!pending?.fromId || !isEditing) return { kind: 'place' }
  if (pending.reconnectKey) {
    const check = canReconnect(pending.reconnectKey, createdId)
    if (!check.ok) return { kind: 'refused', message: check.message }
    return {
      kind: 'reconnect',
      key: pending.reconnectKey,
      prerequisiteId: createdId,
    }
  }
  const check = canConnect(pending.fromId, createdId)
  if (!check.ok) return { kind: 'refused', message: check.message }
  return {
    kind: 'add',
    featureId: pending.fromId,
    prerequisiteId: createdId,
  }
}

export const filterPalette = <
  T extends { id: number; name: string },
>(
  features: T[],
  search: string,
  connectedIds: Set<number>,
  mode: 'all' | 'connected' | 'unconnected',
) => {
  const query = search.trim().toLowerCase()
  return features
    .filter((feature) => feature.name.toLowerCase().includes(query))
    .filter((feature) => {
      if (mode === 'connected') return connectedIds.has(feature.id)
      if (mode === 'unconnected') return !connectedIds.has(feature.id)
      return true
    })
}
