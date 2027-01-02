import { StatusBadgeTone } from 'components/base/StatusBadge'
import { PlanStage, Rollout, RolloutPlan, RolloutStatus } from './types'

const HOURS_PER_DAY = 24

// The share a stage ends on: its ramp target, or its starting share
export const stageEnd = (stage: PlanStage): number =>
  stage.ramp?.upTo ?? stage.percentage

const rampHours = (stage: PlanStage): number => {
  if (!stage.ramp || stage.ramp.increaseBy <= 0) return 0
  const steps = Math.ceil(
    (stage.ramp.upTo - stage.percentage) / stage.ramp.increaseBy,
  )
  return Math.max(0, steps) * stage.ramp.everyDays * HOURS_PER_DAY
}

const waitHours = (stage: PlanStage): number => {
  if (stage.waitDays === null) return 0
  return stage.waitUnit === 'hours'
    ? stage.waitDays
    : stage.waitDays * HOURS_PER_DAY
}

export const stageHours = (stage: PlanStage): number =>
  rampHours(stage) + waitHours(stage)

// "Day 1", "Days 4 to 10", "12 hours", "From day 11"
export const stageDurations = (stages: PlanStage[]): string[] => {
  let hour = 0
  return stages.map((stage) => {
    const length = stageHours(stage)
    const startDay = Math.floor(hour / HOURS_PER_DAY) + 1
    if (stage.waitDays === null && !stage.ramp) return `From day ${startDay}`
    if (length < HOURS_PER_DAY) {
      hour += length
      return `${length} ${length === 1 ? 'hour' : 'hours'}`
    }
    const endDay = Math.floor((hour + length - 1) / HOURS_PER_DAY) + 1
    hour += length
    return startDay === endDay
      ? `Day ${startDay}`
      : `Days ${startDay} to ${endDay}`
  })
}

// "10% of users" or "10% to 50%, +10% every day"
export const stageAudience = (stage: PlanStage): string => {
  if (!stage.ramp) return `${stage.percentage}% of users`
  const every =
    stage.ramp.everyDays === 1 ? 'day' : `${stage.ramp.everyDays} days`
  return `${stage.percentage}% to ${stage.ramp.upTo}%, +${stage.ramp.increaseBy}% every ${every}`
}

// What is wrong with one stage, shown on that stage
export const stageIssue = (
  stages: PlanStage[],
  index: number,
): string | null => {
  const stage = stages[index]
  if (stage.percentage <= 0) return 'Show it to at least 1% of users.'
  if (stage.ramp && stage.ramp.upTo <= stage.percentage) {
    return 'Ramp up to more users than the stage starts with.'
  }
  const previous = stages[index - 1]
  if (previous && stage.percentage <= stageEnd(previous)) {
    return `Needs more than ${stageEnd(previous)}%, where stage ${index} ends.`
  }
  return null
}

// Each stage must reach more users than the one before it
export const stagesError = (stages: PlanStage[]): string | null => {
  if (stages.some((s) => s.percentage <= 0)) {
    return 'Every stage needs to show the feature to at least 1% of users.'
  }
  const ramp = stages.findIndex(
    (s) => s.ramp && (s.ramp.upTo <= s.percentage || s.ramp.increaseBy <= 0),
  )
  if (ramp >= 0) {
    return `Stage ${
      ramp + 1
    } needs to ramp up to more users than it starts with.`
  }
  const index = stages.findIndex(
    (s, i) => i > 0 && s.percentage <= stageEnd(stages[i - 1]),
  )
  return index > 0
    ? `Stage ${index + 1} needs more users than stage ${index} ends on.`
    : null
}

export const totalDays = (stages: PlanStage[]): number =>
  Math.ceil(
    stages.reduce((sum, stage) => sum + stageHours(stage), 0) / HOURS_PER_DAY,
  )

export const planSummary = (plan: RolloutPlan): string => {
  const first = plan.stages[0]?.percentage ?? 0
  const lastStage = plan.stages[plan.stages.length - 1]
  const last = lastStage ? stageEnd(lastStage) : 0
  const count = plan.stages.length
  return `${count} ${
    count === 1 ? 'stage' : 'stages'
  } · ${first}% to ${last}% over ${totalDays(plan.stages)} days`
}

export const stageProgress = (
  rollout: Rollout,
  plan: RolloutPlan | undefined,
): string => {
  if (!plan) return ''
  if (rollout.status === 'scheduled') return 'Not started'
  if (rollout.status === 'cancelled') return 'Stopped early'
  const stage = plan.stages[rollout.currentStage]
  return `Stage ${rollout.currentStage + 1} of ${plan.stages.length} · ${
    stage?.percentage ?? 0
  }% of users`
}

export const nextStep = (rollout: Rollout): string => {
  switch (rollout.status) {
    case 'scheduled':
      return `Starts ${rollout.scheduledFor}`
    case 'paused':
      return 'Paused'
    case 'completed':
      return 'Finished'
    case 'cancelled':
      return 'Cancelled'
    default:
      return rollout.nextStageAt ? `Next stage ${rollout.nextStageAt}` : ''
  }
}

export const STATUS_LABELS: Record<RolloutStatus, string> = {
  cancelled: 'Cancelled',
  completed: 'Completed',
  paused: 'Paused',
  running: 'Running',
  scheduled: 'Scheduled',
}

export const STATUS_TONES: Record<RolloutStatus, StatusBadgeTone> = {
  cancelled: 'neutral',
  completed: 'neutral',
  paused: 'warning',
  running: 'success',
  scheduled: 'info',
}

export const filledSegments = (rollout: Rollout): number => {
  if (rollout.status === 'scheduled') return 0
  return rollout.currentStage + 1
}

const ACTIVE: RolloutStatus[] = ['running', 'paused', 'scheduled']

// Rollouts still running on a plan; a plan in use can't be deleted
export const activeUses = (plan: RolloutPlan, rollouts: Rollout[]) =>
  rollouts.filter((r) => r.planId === plan.id && ACTIVE.includes(r.status))
    .length

// Last used first; never-used plans by newest, so a new plan shows up
export const byRecentUse = (plans: RolloutPlan[]) =>
  [...plans].sort((a, b) => {
    if (a.lastUsedAt && b.lastUsedAt)
      return b.lastUsedAt.localeCompare(a.lastUsedAt)
    if (a.lastUsedAt || b.lastUsedAt) return a.lastUsedAt ? -1 : 1
    return b.id - a.id
  })

export const formatDay = (iso: string | null) =>
  iso
    ? // A bare date is local, not UTC, or it shows a day early
      new Date(iso.length === 10 ? `${iso}T00:00` : iso).toLocaleDateString(
        'en-GB',
        {
          day: 'numeric',
          month: 'short',
        },
      )
    : 'Never'
