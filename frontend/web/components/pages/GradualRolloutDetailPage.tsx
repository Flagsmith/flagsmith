import { FC, useState } from 'react'
import { Link, useHistory, useParams } from 'react-router-dom'
import cn from 'classnames'
import Button from 'components/base/forms/Button'
import Chip from 'components/base/Chip'
import ContentCard from 'components/base/grid/ContentCard'
import StatusBadge from 'components/base/StatusBadge'
import ProgressBar from 'components/base/ProgressBar'
import { BodyText, HeadingText } from 'components/base/typography'
import EmptyState from 'components/EmptyState'
import Loader from 'components/Loader'
import Tabs from 'components/navigation/TabMenu/Tabs'
import TabItem from 'components/navigation/TabMenu/TabItem'
import { ConfirmModal } from 'components/base/Modal'
import { useRouteContext } from 'components/providers/RouteContext'
import {
  useGetPlanQuery,
  useGetRolloutQuery,
  useSetRolloutAssigneeMutation,
  useSetRolloutPausedMutation,
  useStartScheduledNowMutation,
} from 'common/services/useGradualRollouts'
import { BarChart, xAxisIntervalFor } from 'components/charts'
import type { ChartDataPoint } from 'components/charts'
import { colorSurfaceAction } from 'common/theme/tokens'
import AboutList from 'components/gradual-rollouts/AboutList'
import CancelRolloutDialog from 'components/gradual-rollouts/CancelRolloutDialog'
import StageTable from 'components/gradual-rollouts/StageTable'
import StatusChip from 'components/gradual-rollouts/StatusChip'
import Select from 'components/base/select/Select'
import {
  ACTION_LABELS,
  PEOPLE,
  SEVERITIES,
  SEVERITY_LABELS,
} from 'components/gradual-rollouts/fixtures'
import { planPath, rolloutsPath } from 'components/gradual-rollouts/routes'
import { RolloutEvent } from 'components/gradual-rollouts/types'
import { filledSegments, nextStep } from 'components/gradual-rollouts/utils'
import 'components/gradual-rollouts/GradualRollouts.scss'

const TONE_CLASSES: Record<RolloutEvent['tone'], string> = {
  action: 'bg-surface-action',
  danger: 'bg-surface-danger',
  neutral: 'bg-surface-emphasis',
  success: 'bg-surface-success',
}

// Prototype: daily evaluations in thousands, stepping up at each stage
const EVALUATIONS: ChartDataPoint[] = [
  2, 2.4, 2.2, 2.6, 2.5, 4.8, 5.1, 5, 9.6, 9.9, 10.2, 10.1, 10.4, 10.6,
].map((value, index) => ({
  day: `${17 + index} Dec`,
  evaluations: Math.round(value * 1000),
}))

const GradualRolloutDetailPage: FC = () => {
  const { environmentId = '', projectId = 0 } = useRouteContext()
  const { rolloutId } = useParams<{ rolloutId: string }>()
  const history = useHistory()
  const { data: rollout, isLoading } = useGetRolloutQuery({
    id: Number(rolloutId),
  })
  const { data: plan } = useGetPlanQuery(
    { id: rollout?.planId ?? 0 },
    { skip: !rollout },
  )
  const [setPaused] = useSetRolloutPausedMutation()
  const [setAssignee] = useSetRolloutAssigneeMutation()
  const [startNow] = useStartScheduledNowMutation()
  const [isCancelling, setIsCancelling] = useState(false)
  const [isPausing, setIsPausing] = useState(false)
  const listPath = rolloutsPath(projectId, environmentId)

  if (isLoading) {
    return (
      <div className='text-center py-5'>
        <Loader />
      </div>
    )
  }
  if (!rollout || !plan) {
    return (
      <div className='gr-page'>
        <EmptyState
          icon='rocket'
          title='Rollout not found'
          description='It may have been cancelled.'
          action={
            <Button onClick={() => history.push(listPath)}>
              Back to rollouts
            </Button>
          }
        />
      </div>
    )
  }

  const isPaused = rollout.status === 'paused'
  const canChange = rollout.status === 'running' || rollout.status === 'paused'
  const isScheduled = rollout.status === 'scheduled'
  const count = plan.stages.length

  return (
    <div className='gr-page gr-col gap-4'>
      <div className='d-flex align-items-center gap-1'>
        <Link to={listPath} className='text-action'>
          <BodyText size='sm' inline>
            Gradual rollouts
          </BodyText>
        </Link>
        <BodyText size='sm' inline muted>
          / {rollout.feature}
        </BodyText>
      </div>
      <div className='gr-col flex-md-row align-items-md-center justify-content-between gap-3'>
        <div className='gr-col gap-1'>
          <div className='d-flex align-items-center gap-2'>
            <HeadingText level={1} size='lg'>
              {rollout.feature}
            </HeadingText>
            <StatusChip status={rollout.status} />
          </div>
          <BodyText muted>
            {plan.name}
            {rollout.startedAt ? ` · started ${rollout.startedAt}` : ''} ·
            assigned to {rollout.assignee}
          </BodyText>
        </div>
        {isScheduled && (
          <div className='d-flex gap-2'>
            <Button
              theme='secondary'
              className='flex-fill'
              onClick={() => setIsCancelling(true)}
            >
              Cancel rollout
            </Button>
            <Button
              className='flex-fill'
              onClick={() => startNow({ id: rollout.id })}
            >
              Start now
            </Button>
          </div>
        )}
        {canChange && (
          <div className='d-flex gap-2'>
            <Button
              theme='secondary'
              className='flex-fill'
              onClick={() => setIsPausing(true)}
            >
              {isPaused ? 'Resume' : 'Pause'}
            </Button>
            <Button
              theme='secondary'
              className='flex-fill'
              onClick={() => setIsCancelling(true)}
            >
              Cancel rollout
            </Button>
          </div>
        )}
      </div>

      <Tabs uncontrolled urlParam='tab'>
        <TabItem tabLabel='Details'>
          <div className='gr-detail pt-4'>
            <div className='gr-col gap-4'>
              <ContentCard
                background='white'
                title='Progress'
                action={
                  <BodyText size='sm' muted>
                    {nextStep(rollout)}
                  </BodyText>
                }
              >
                <ProgressBar
                  segments={count}
                  value={filledSegments(rollout) / count}
                  label='Rollout progress'
                />
                <StageTable
                  stages={plan.stages}
                  currentStage={
                    rollout.status === 'scheduled'
                      ? undefined
                      : rollout.currentStage
                  }
                  collapseAfter={5}
                />
              </ContentCard>
              <ContentCard
                background='white'
                title='Health'
                action={
                  <StatusBadge
                    tone={rollout.health === 'healthy' ? 'success' : 'warning'}
                  >
                    {rollout.health === 'healthy' ? 'Healthy' : 'Unhealthy'}
                  </StatusBadge>
                }
              >
                <BodyText size='sm' muted>
                  {plan.provider
                    ? `${
                        plan.provider
                      } · last report 4 minutes ago. On a warning: ${ACTION_LABELS[
                        plan.rules.warning
                      ].toLowerCase()}.`
                    : "No health provider on this plan, so problems won't stop it."}
                </BodyText>
              </ContentCard>
            </div>
            <ContentCard background='white' title='About'>
              <AboutList
                items={[
                  {
                    label: 'Plan',
                    value: (
                      <Link
                        to={planPath(projectId, environmentId, plan.id)}
                        className='text-action'
                      >
                        <BodyText size='sm' inline>
                          {plan.name}
                        </BodyText>
                      </Link>
                    ),
                  },
                  {
                    label: 'Assigned to',
                    value: (
                      <Select
                        aria-label='Assigned to'
                        searchable
                        options={PEOPLE.map((p) => ({ label: p, value: p }))}
                        value={rollout.assignee}
                        onChange={(assignee) =>
                          setAssignee({ assignee, id: rollout.id })
                        }
                      />
                    ),
                  },
                  { label: 'Audience', value: rollout.audience },
                  ...(plan.tags.length
                    ? [
                        {
                          label: 'Tags',
                          value: (
                            <div className='d-flex flex-wrap gap-1'>
                              {plan.tags.map((tag) => (
                                <Chip key={tag} size='sm' variant='accent'>
                                  {tag}
                                </Chip>
                              ))}
                            </div>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            </ContentCard>
          </div>
        </TabItem>
        <TabItem tabLabel='Health'>
          <div className='gr-col gap-4 pt-4'>
            <ContentCard
              background='white'
              title={plan.provider ?? 'No provider'}
              action={
                plan.provider && (
                  <StatusBadge tone='success'>Healthy</StatusBadge>
                )
              }
            >
              <BodyText size='sm' muted>
                Last report 4 minutes ago
              </BodyText>
            </ContentCard>
            <ContentCard background='white' title='When the provider reports'>
              {SEVERITIES.map((severity) => (
                <div key={severity} className='d-flex gap-3'>
                  <BodyText size='sm' weight='semibold' className='w-25'>
                    {SEVERITY_LABELS[severity]}
                  </BodyText>
                  <BodyText size='sm'>
                    {ACTION_LABELS[plan.rules[severity]]}
                  </BodyText>
                </div>
              ))}
            </ContentCard>
            <ContentCard background='white' title='Health events'>
              <BodyText size='sm' muted>
                No health events since this rollout started.
              </BodyText>
            </ContentCard>
          </div>
        </TabItem>
        <TabItem tabLabel='History'>
          <div className='pt-4'>
            <ContentCard background='white' title='History'>
              {rollout.history.map((event, index) => (
                <div key={index} className='d-flex gap-3 py-2 border-bottom'>
                  <span
                    className={cn(
                      'gr-history__dot rounded-full',
                      TONE_CLASSES[event.tone],
                    )}
                  />
                  <div className='gr-col flex-fill'>
                    <BodyText size='sm' weight='semibold'>
                      {event.title}
                    </BodyText>
                    <BodyText size='sm' muted>
                      {event.detail}
                    </BodyText>
                  </div>
                  <BodyText size='xs' muted>
                    {event.at}
                  </BodyText>
                </div>
              ))}
            </ContentCard>
          </div>
        </TabItem>
        <TabItem tabLabel='Flag events'>
          <div className='pt-4'>
            <ContentCard
              background='white'
              title='Flag evaluations'
              action={
                <BodyText size='sm' muted>
                  Last 14 days
                </BodyText>
              }
            >
              <BarChart
                data={EVALUATIONS}
                series={['evaluations']}
                seriesLabels={{ evaluations: 'Evaluations' }}
                colorMap={{ evaluations: colorSurfaceAction }}
                verticalGrid={false}
                xAxisInterval={xAxisIntervalFor(EVALUATIONS.length)}
              />
              <BodyText size='sm' muted>
                Steps up at each stage. New data shows up within 30 minutes.
              </BodyText>
            </ContentCard>
          </div>
        </TabItem>
      </Tabs>

      <CancelRolloutDialog
        rollout={isCancelling ? rollout : null}
        plan={plan}
        onClose={() => setIsCancelling(false)}
        onCancelled={() => history.push(listPath)}
      />
      <ConfirmModal
        open={isPausing}
        onOpenChange={(open) => !open && setIsPausing(false)}
        title={isPaused ? 'Resume rollout?' : 'Pause rollout?'}
        body={
          isPaused
            ? `${rollout.feature} carries on from stage ${
                rollout.currentStage + 1
              }.`
            : `${rollout.feature} stays at its current stage until you resume.`
        }
        confirmLabel={isPaused ? 'Resume rollout' : 'Pause rollout'}
        onConfirm={() => setPaused({ id: rollout.id, paused: !isPaused })}
      />
    </div>
  )
}

export default GradualRolloutDetailPage
