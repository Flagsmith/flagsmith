import { FC, useMemo, useState } from 'react'
import { Link, useHistory, useLocation } from 'react-router-dom'
import Button from 'components/base/forms/Button'
import ContentCard from 'components/base/grid/ContentCard'
import { BodyText, HeadingText } from 'components/base/typography'
import EmptyState from 'components/EmptyState'
import ExperimentsListControls from 'components/experiments/ExperimentsListControls'
import Icon from 'components/icons/Icon'
import Loader from 'components/Loader'
import { ConfirmModal } from 'components/base/Modal'
import { useRouteContext } from 'components/providers/RouteContext'
import {
  useGetPlansQuery,
  useGetRolloutsQuery,
  useSetRolloutPausedMutation,
} from 'common/services/useGradualRollouts'
import CancelRolloutDialog from 'components/gradual-rollouts/CancelRolloutDialog'
import PlanCard from 'components/gradual-rollouts/PlanCard'
import RolloutList from 'components/gradual-rollouts/RolloutList'
import useElementWidth from 'components/gradual-rollouts/useElementWidth'
import usePlanActions from 'components/gradual-rollouts/usePlanActions'
import {
  newPlanPath,
  plansPath,
  rolloutPath,
} from 'components/gradual-rollouts/routes'
import { Rollout, RolloutStatus } from 'components/gradual-rollouts/types'
import {
  STATUS_LABELS,
  activeUses,
  byRecentUse,
} from 'components/gradual-rollouts/utils'
import 'components/gradual-rollouts/GradualRollouts.scss'

type StatusFilter = RolloutStatus | 'all'

const STATUS_ORDER: RolloutStatus[] = [
  'running',
  'paused',
  'scheduled',
  'completed',
  'cancelled',
]

const STATUS_TABS: StatusFilter[] = ['all', ...STATUS_ORDER]

// Match .gr-plan-cards: minimum card width and gap
const CARD_MIN = 280
const CARD_GAP = 16
const PHONE_CARDS = 4

const GradualRolloutsPage: FC = () => {
  const { environmentId = '', projectId = 0 } = useRouteContext()
  const history = useHistory()
  const { search: query } = useLocation()
  // Prototype: ?demo=empty or ?demo=no-rollouts shows the empty states
  const demo = new URLSearchParams(query).get('demo')
  const { data: allPlans, isLoading } = useGetPlansQuery()
  const { data: allRollouts } = useGetRolloutsQuery()
  const plans = useMemo(
    () => (demo === 'empty' ? [] : allPlans ?? []),
    [allPlans, demo],
  )
  const rollouts = useMemo(
    () => (demo ? [] : allRollouts ?? []),
    [allRollouts, demo],
  )

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [cancelTarget, setCancelTarget] = useState<Rollout | null>(null)
  const [pauseTarget, setPauseTarget] = useState<Rollout | null>(null)
  const [setPaused] = useSetRolloutPausedMutation()
  const { actions: planActions, dialogs, startRollout } = usePlanActions(plans)
  const { ref: rowRef, width: rowWidth } = useElementWidth<HTMLDivElement>()
  // One row only, so rollouts stay in view however many plans there are.
  // Phones swipe through a few instead.
  const fit =
    rowWidth > 0 && rowWidth < CARD_MIN * 2
      ? PHONE_CARDS
      : Math.max(1, Math.floor((rowWidth + CARD_GAP) / (CARD_MIN + CARD_GAP)))
  const recent = useMemo(
    () => byRecentUse(plans).slice(0, rowWidth ? fit : PHONE_CARDS),
    [plans, fit, rowWidth],
  )

  const visible = useMemo(
    () =>
      rollouts
        .filter((r) => status === 'all' || r.status === status)
        .filter((r) => r.feature.includes(search.trim().toLowerCase()))
        .sort(
          (a, b) =>
            STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status),
        ),
    [rollouts, search, status],
  )

  // "Running (2)", as on the Experiments page
  const tabLabel = (tab: StatusFilter) => {
    const count =
      tab === 'all'
        ? rollouts.length
        : rollouts.filter((r) => r.status === tab).length
    const label = tab === 'all' ? 'All' : STATUS_LABELS[tab]
    return count > 0 ? `${label} (${count})` : label
  }

  const goTo = (path: string) => history.push(path)

  if (isLoading) {
    return (
      <div className='text-center py-5'>
        <Loader />
      </div>
    )
  }

  const header = (
    <div className='gr-col flex-md-row align-items-md-center justify-content-between gap-3 mb-4'>
      <div className='gr-col gap-1'>
        <HeadingText level={1} size='lg'>
          Gradual rollouts
        </HeadingText>
        <BodyText muted>
          Release a feature to a growing share of users, one stage at a time.
        </BodyText>
      </div>
      {plans.length > 0 && (
        <div className='d-flex gap-2'>
          <Button
            theme='secondary'
            className='flex-fill'
            onClick={() => goTo(newPlanPath(projectId, environmentId))}
          >
            Create plan
          </Button>
          <Button className='flex-fill' onClick={startRollout}>
            Start a rollout
          </Button>
        </div>
      )}
    </div>
  )

  return (
    <div className='gr-page'>
      {header}
      {plans.length === 0 ? (
        <ContentCard background='white'>
          <EmptyState
            icon='rocket'
            title='No rollout plans yet'
            description={
              <div className='gr-col align-items-center gap-1'>
                <span>Create a plan to:</span>
                <span>
                  Set one standard for how your team releases features
                </span>
                <span>Roll features out in stages, automatically</span>
                <span>Reuse a complex release plan for any feature</span>
              </div>
            }
            action={
              <Button
                onClick={() => goTo(newPlanPath(projectId, environmentId))}
              >
                Create a plan
              </Button>
            }
          />
        </ContentCard>
      ) : (
        <div className='gr-col gap-5'>
          <section className='gr-col gap-3'>
            <div className='d-flex align-items-center justify-content-between gap-2'>
              <HeadingText level={2} size='sm'>
                {recent.length < plans.length ? 'Recently used plans' : 'Plans'}
              </HeadingText>
              {recent.length < plans.length && (
                <Link
                  to={plansPath(projectId, environmentId)}
                  className='text-action'
                >
                  <BodyText size='sm' weight='semibold' inline>
                    All plans ({plans.length})
                  </BodyText>
                </Link>
              )}
            </div>
            <div className='gr-plan-cards' ref={rowRef}>
              {recent.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  uses={activeUses(plan, allRollouts ?? [])}
                  {...planActions}
                />
              ))}
            </div>
          </section>
          <section className='gr-col gap-3'>
            <div className='gr-col flex-md-row align-items-md-center justify-content-between gap-2'>
              <HeadingText level={2} size='sm'>
                Rollouts
              </HeadingText>
            </div>
            {rollouts.length > 0 && (
              <ExperimentsListControls<StatusFilter>
                tabs={STATUS_TABS.map((value) => ({
                  label: tabLabel(value),
                  value,
                }))}
                activeTab={status}
                onTabChange={setStatus}
                searchInput={search}
                onSearchChange={setSearch}
                searchPlaceholder='Search rollouts...'
              />
            )}
            {rollouts.length === 0 && (
              <ContentCard background='white'>
                <EmptyState
                  icon='rocket'
                  title='No rollouts yet'
                  description='Pick a plan and a feature to start releasing it in stages.'
                  action={
                    <Button theme='secondary' onClick={startRollout}>
                      Start a rollout
                    </Button>
                  }
                />
              </ContentCard>
            )}
            {rollouts.length > 0 && visible.length === 0 && (
              <BodyText muted className='py-4 text-center'>
                <Icon name='search' width={16} /> No rollouts match your
                filters.
              </BodyText>
            )}
            {visible.length > 0 && (
              <RolloutList
                rollouts={visible}
                plans={plans}
                onOpen={(r) =>
                  goTo(rolloutPath(projectId, environmentId, r.id))
                }
                onTogglePause={setPauseTarget}
                onCancel={setCancelTarget}
              />
            )}
          </section>
        </div>
      )}

      {dialogs}
      <CancelRolloutDialog
        rollout={cancelTarget}
        plan={plans.find((p) => p.id === cancelTarget?.planId)}
        onClose={() => setCancelTarget(null)}
      />
      <ConfirmModal
        open={!!pauseTarget}
        onOpenChange={(open) => !open && setPauseTarget(null)}
        title={
          pauseTarget?.status === 'paused'
            ? 'Resume rollout?'
            : 'Pause rollout?'
        }
        body={
          pauseTarget?.status === 'paused'
            ? `${pauseTarget.feature} carries on from stage ${
                pauseTarget.currentStage + 1
              }.`
            : `${pauseTarget?.feature} stays at its current stage until you resume.`
        }
        confirmLabel={
          pauseTarget?.status === 'paused' ? 'Resume rollout' : 'Pause rollout'
        }
        onConfirm={async () => {
          if (!pauseTarget) return
          await setPaused({
            id: pauseTarget.id,
            paused: pauseTarget.status !== 'paused',
          }).unwrap()
        }}
      />
    </div>
  )
}

export default GradualRolloutsPage
