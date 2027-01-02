import {
  useGetPlansQuery,
  useGetRolloutsQuery,
} from 'common/services/useGradualRollouts'
import { Rollout, RolloutPlan, RolloutStatus } from './types'

const LIVE: RolloutStatus[] = ['running', 'paused', 'scheduled']

export type FeatureRollout = {
  rollout: Rollout
  plan: RolloutPlan | undefined
  percentage: number
}

// The live rollout (running, paused or scheduled) for a feature, if any.
// Prototype: matches by feature name against the fake data.
const useFeatureRollout = (featureName: string): FeatureRollout | null => {
  const { data: rollouts = [] } = useGetRolloutsQuery()
  const { data: plans = [] } = useGetPlansQuery()
  const rollout = rollouts.find(
    (r) => r.feature === featureName && LIVE.includes(r.status),
  )
  if (!rollout) return null
  const plan = plans.find((p) => p.id === rollout.planId)
  const percentage =
    rollout.status === 'scheduled'
      ? 0
      : plan?.stages[rollout.currentStage]?.percentage ?? 0
  return { percentage, plan, rollout }
}

export default useFeatureRollout
