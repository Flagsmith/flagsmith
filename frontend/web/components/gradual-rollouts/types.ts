// Prototype types. They describe what the designs need, not an agreed API.

export type HealthAction = 'ignore' | 'rollback' | 'cancel'

export type HealthSeverity = 'informational' | 'warning' | 'error' | 'critical'

export type WaitUnit = 'days' | 'hours'

// Within a stage, raise the share step by step instead of in one jump
export type StageRamp = {
  increaseBy: number
  everyDays: number
  upTo: number
}

export type PlanStage = {
  // Share of users when the stage starts
  percentage: number
  // Time to wait before the next stage. The last stage has none.
  waitDays: number | null
  waitUnit?: WaitUnit
  ramp?: StageRamp
}

export type RolloutPlan = {
  id: number
  name: string
  description: string
  tags: string[]
  // Features the plan suggests when starting a rollout
  features?: string[]
  stages: PlanStage[]
  provider: string | null
  rules: Record<HealthSeverity, HealthAction>
  isDraft: boolean
  author: string
  createdAt: string
  updatedAt: string
  // When a rollout last started with this plan (ISO), null if never
  lastUsedAt: string | null
}

export type RolloutStatus =
  | 'running'
  | 'paused'
  | 'scheduled'
  | 'completed'
  | 'cancelled'

export type RolloutEvent = {
  title: string
  detail: string
  at: string
  tone: 'action' | 'success' | 'neutral' | 'danger'
}

export type Rollout = {
  id: number
  planId: number
  feature: string
  audience: string
  assignee: string
  status: RolloutStatus
  // Index of the stage the rollout is in, from 0
  currentStage: number
  startedAt: string | null
  scheduledFor: string | null
  nextStageAt: string | null
  health: 'healthy' | 'unhealthy'
  history: RolloutEvent[]
}

export type CancelOutcome = 'keep' | 'off'
