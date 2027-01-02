import { service } from 'common/service'
import {
  initialPlans,
  initialRollouts,
} from 'components/gradual-rollouts/fixtures'
import {
  CancelOutcome,
  Rollout,
  RolloutPlan,
} from 'components/gradual-rollouts/types'

// Prototype only: an in-memory store stands in for the API, so the screens
// can be clicked through before the backend exists. Reloading resets it.
let plans: RolloutPlan[] = [...initialPlans]
let rollouts: Rollout[] = [...initialRollouts]
let nextId = 100

const ok = <T>(data: T) => ({ data })
const notFound = { error: { data: 'Not found', status: 404 } }

type NewPlan = Omit<
  RolloutPlan,
  'id' | 'author' | 'createdAt' | 'updatedAt' | 'lastUsedAt'
>
type NewRollout = Pick<
  Rollout,
  'planId' | 'feature' | 'audience' | 'assignee'
> & { schedule: boolean }

export const gradualRolloutsService = service
  .enhanceEndpoints({ addTagTypes: ['GradualRollout'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      cancelRollout: builder.mutation<
        Rollout | undefined,
        { id: number; outcome: CancelOutcome }
      >({
        invalidatesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: ({ id, outcome }) => {
          rollouts = rollouts.map((r) =>
            r.id === id
              ? {
                  ...r,
                  history: [
                    {
                      at: 'Just now',
                      detail:
                        outcome === 'keep'
                          ? 'Kept at the current percentage'
                          : 'Turned off for everyone',
                      title: 'Rollout cancelled',
                      tone: 'danger',
                    },
                    ...r.history,
                  ],
                  nextStageAt: null,
                  status: 'cancelled',
                }
              : r,
          )
          return ok(rollouts.find((r) => r.id === id))
        },
      }),
      createPlan: builder.mutation<RolloutPlan, NewPlan>({
        invalidatesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: (body) => {
          const plan: RolloutPlan = {
            ...body,
            author: 'Talisson Costa',
            createdAt: '31 Dec 2026',
            id: nextId++,
            lastUsedAt: null,
            updatedAt: '31 Dec 2026',
          }
          plans = [...plans, plan]
          return ok(plan)
        },
      }),
      deletePlan: builder.mutation<undefined, { id: number }>({
        invalidatesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: ({ id }) => {
          plans = plans.filter((p) => p.id !== id)
          return ok(undefined)
        },
      }),
      getPlan: builder.query<RolloutPlan, { id: number }>({
        providesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: ({ id }) => {
          const plan = plans.find((p) => p.id === id)
          return plan ? ok(plan) : notFound
        },
      }),
      getPlans: builder.query<RolloutPlan[], void>({
        providesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: () => ok(plans),
      }),
      getRollout: builder.query<Rollout, { id: number }>({
        providesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: ({ id }) => {
          const rollout = rollouts.find((r) => r.id === id)
          return rollout ? ok(rollout) : notFound
        },
      }),
      getRollouts: builder.query<Rollout[], void>({
        providesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: () => ok(rollouts),
      }),
      setRolloutAssignee: builder.mutation<
        Rollout | undefined,
        { id: number; assignee: string }
      >({
        invalidatesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: ({ assignee, id }) => {
          rollouts = rollouts.map((r) => (r.id === id ? { ...r, assignee } : r))
          return ok(rollouts.find((r) => r.id === id))
        },
      }),
      setRolloutPaused: builder.mutation<
        Rollout | undefined,
        { id: number; paused: boolean }
      >({
        invalidatesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: ({ id, paused }) => {
          rollouts = rollouts.map((r) =>
            r.id === id
              ? {
                  ...r,
                  history: [
                    {
                      at: 'Just now',
                      detail: 'By Talisson Costa',
                      title: paused ? 'Rollout paused' : 'Rollout resumed',
                      tone: 'neutral',
                    },
                    ...r.history,
                  ],
                  nextStageAt: paused ? null : 'in 2 days',
                  status: paused ? 'paused' : 'running',
                }
              : r,
          )
          return ok(rollouts.find((r) => r.id === id))
        },
      }),
      startRollout: builder.mutation<Rollout, NewRollout>({
        invalidatesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: ({ schedule, ...body }) => {
          const plan = plans.find((p) => p.id === body.planId)
          const rollout: Rollout = {
            ...body,
            currentStage: 0,
            health: 'healthy',
            history: [
              {
                at: 'Just now',
                detail: schedule
                  ? 'Starts 2 Jan, 09:00'
                  : `Shown to ${plan?.stages[0]?.percentage ?? 0}% of users`,
                title: schedule ? 'Rollout scheduled' : 'Rollout started',
                tone: 'neutral',
              },
            ],
            id: nextId++,
            nextStageAt: schedule
              ? null
              : `in ${plan?.stages[0]?.waitDays ?? 1} days`,
            scheduledFor: schedule ? '2 Jan, 09:00' : null,
            startedAt: schedule ? null : '31 Dec',
            status: schedule ? 'scheduled' : 'running',
          }
          rollouts = [rollout, ...rollouts]
          plans = plans.map((p) =>
            p.id === body.planId
              ? { ...p, lastUsedAt: new Date().toISOString() }
              : p,
          )
          return ok(rollout)
        },
      }),
      startScheduledNow: builder.mutation<Rollout | undefined, { id: number }>({
        invalidatesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: ({ id }) => {
          rollouts = rollouts.map((r) =>
            r.id === id
              ? {
                  ...r,
                  history: [
                    {
                      at: 'Just now',
                      detail: 'Started early by Talisson Costa',
                      title: 'Rollout started',
                      tone: 'action',
                    },
                    ...r.history,
                  ],
                  nextStageAt: 'in 3 days',
                  scheduledFor: null,
                  startedAt: '31 Dec',
                  status: 'running',
                }
              : r,
          )
          return ok(rollouts.find((r) => r.id === id))
        },
      }),
      updatePlan: builder.mutation<RolloutPlan, RolloutPlan>({
        invalidatesTags: [{ id: 'LIST', type: 'GradualRollout' }],
        queryFn: (plan) => {
          const updated = { ...plan, updatedAt: '31 Dec 2026' }
          plans = plans.map((p) => (p.id === plan.id ? updated : p))
          return ok(updated)
        },
      }),
    }),
  })

export const {
  useCancelRolloutMutation,
  useCreatePlanMutation,
  useDeletePlanMutation,
  useGetPlanQuery,
  useGetPlansQuery,
  useGetRolloutQuery,
  useGetRolloutsQuery,
  useSetRolloutAssigneeMutation,
  useSetRolloutPausedMutation,
  useStartRolloutMutation,
  useStartScheduledNowMutation,
  useUpdatePlanMutation,
} = gradualRolloutsService
