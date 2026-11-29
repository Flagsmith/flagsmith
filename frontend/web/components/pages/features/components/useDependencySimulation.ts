import { useCallback, useMemo, useState } from 'react'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { edgeKeysOf } from './dependencyDraft'
import type { LayoutEdge } from './environmentDependencyLayout'
import {
  analyzeSimulationImpact,
  ConfiguredOverrides,
  simulatedFeatureStates,
} from './dependencySimulation'

export const useDependencySimulation = (
  liveFeatures: FeatureEnvironmentDependencyState[],
  edges: LayoutEdge[],
) => {
  const [overrides, setOverrides] = useState<ConfiguredOverrides>({})
  const [affectedView, setAffectedView] = useState(false)

  const edgeKeys = useMemo(() => edgeKeysOf(edges), [edges])
  const isActive = Object.keys(overrides).length > 0

  const impact = useMemo(
    () => analyzeSimulationImpact(liveFeatures, edgeKeys, overrides),
    [liveFeatures, edgeKeys, overrides],
  )

  const simulatedStates = useMemo(
    () => simulatedFeatureStates(liveFeatures, edgeKeys, overrides),
    [liveFeatures, edgeKeys, overrides],
  )

  const setSimulatedConfigured = useCallback(
    (featureId: number, enabled: boolean, liveValue: boolean | null) => {
      setOverrides((current) => {
        const next = { ...current }
        if (liveValue === enabled) {
          delete next[featureId]
        } else {
          next[featureId] = enabled
        }
        if (Object.keys(next).length === 0) {
          setAffectedView(false)
        } else if (!Object.keys(current).length) {
          setAffectedView(true)
        }
        return next
      })
    },
    [],
  )

  const resetFeature = useCallback((featureId: number) => {
    setOverrides((current) => {
      const next = { ...current }
      delete next[featureId]
      if (Object.keys(next).length === 0) {
        setAffectedView(false)
      }
      return next
    })
  }, [])

  const resetAll = useCallback(() => {
    setOverrides({})
    setAffectedView(false)
  }, [])

  const startWithFeatureOff = useCallback(
    (featureId: number) => {
      const live = liveFeatures.find((f) => f.id === featureId)
      if (!live || live.configured_enabled === false) {
        setOverrides({ [featureId]: false })
      } else {
        setOverrides({ [featureId]: false })
      }
      setAffectedView(true)
    },
    [liveFeatures],
  )

  return {
    affectedView,
    impact,
    isActive,
    overrides,
    resetAll,
    resetFeature,
    setAffectedView,
    setSimulatedConfigured,
    simulatedStates,
    startWithFeatureOff,
  }
}

export type DependencySimulation = ReturnType<typeof useDependencySimulation>