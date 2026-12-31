import { FC, useState } from 'react'
import { Link, useHistory, useParams } from 'react-router-dom'
import Button from 'components/base/forms/Button'
import Chip from 'components/base/Chip'
import DropdownMenu, { DropdownMenuItem } from 'components/base/DropdownMenu'
import { ConfirmModal } from 'components/base/Modal'
import StatusBadge from 'components/base/StatusBadge'
import ContentCard from 'components/base/grid/ContentCard'
import { BodyText, HeadingText } from 'components/base/typography'
import EmptyState from 'components/EmptyState'
import Loader from 'components/Loader'
import { useRouteContext } from 'components/providers/RouteContext'
import {
  useDeletePlanMutation,
  useGetPlanQuery,
  useGetPlansQuery,
  useGetRolloutsQuery,
} from 'common/services/useGradualRollouts'
import AboutList from 'components/gradual-rollouts/AboutList'
import StageTable from 'components/gradual-rollouts/StageTable'
import StartRolloutDialog from 'components/gradual-rollouts/StartRolloutDialog'
import StatusChip from 'components/gradual-rollouts/StatusChip'
import {
  ACTION_LABELS,
  SEVERITIES,
  SEVERITY_LABELS,
} from 'components/gradual-rollouts/fixtures'
import {
  newPlanPath,
  rolloutPath,
  rolloutsPath,
  plansPath,
} from 'components/gradual-rollouts/routes'
import { planSummary, stageProgress } from 'components/gradual-rollouts/utils'
import 'components/gradual-rollouts/GradualRollouts.scss'

const GradualRolloutPlanPage: FC = () => {
  const { environmentId = '', projectId = 0 } = useRouteContext()
  const { planId } = useParams<{ planId: string }>()
  const history = useHistory()
  const { data: plan, isLoading } = useGetPlanQuery({ id: Number(planId) })
  const { data: plans = [] } = useGetPlansQuery()
  const { data: rollouts = [] } = useGetRolloutsQuery()
  const [isStarting, setIsStarting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deletePlan] = useDeletePlanMutation()
  const listPath = rolloutsPath(projectId, environmentId)

  if (isLoading) {
    return (
      <div className='text-center py-5'>
        <Loader />
      </div>
    )
  }
  if (!plan) {
    return (
      <div className='gr-page'>
        <EmptyState
          icon='rocket'
          title='Plan not found'
          action={
            <Button onClick={() => history.push(listPath)}>
              Back to rollouts
            </Button>
          }
        />
      </div>
    )
  }

  const using = rollouts.filter(
    (r) =>
      r.planId === plan.id &&
      ['running', 'paused', 'scheduled'].includes(r.status),
  )

  return (
    <div className='gr-page gr-col gap-4'>
      <div className='d-flex align-items-center gap-1'>
        <Link to={listPath} className='text-action'>
          <BodyText size='sm' inline>
            Gradual rollouts
          </BodyText>
        </Link>
        <BodyText size='sm' inline muted>
          /
        </BodyText>
        <Link to={plansPath(projectId, environmentId)} className='text-action'>
          <BodyText size='sm' inline>
            Plans
          </BodyText>
        </Link>
        <BodyText size='sm' inline muted>
          / {plan.name}
        </BodyText>
      </div>
      <div className='gr-col flex-md-row align-items-md-center justify-content-between gap-3'>
        <div className='gr-col gap-1'>
          <div className='d-flex flex-wrap align-items-center gap-2'>
            <HeadingText level={1} size='lg'>
              {plan.name}
            </HeadingText>
            {plan.isDraft && <StatusBadge tone='neutral'>Draft</StatusBadge>}
            {plan.tags.map((tag) => (
              <Chip key={tag} size='sm' variant='accent'>
                {tag}
              </Chip>
            ))}
          </div>
          <BodyText muted>
            {planSummary(plan)} · created by {plan.author} on {plan.createdAt}
          </BodyText>
          {plan.description && (
            <BodyText className='pt-1'>{plan.description}</BodyText>
          )}
        </div>
        <div className='d-flex gap-2'>
          <Button
            theme='secondary'
            className='flex-fill'
            onClick={() =>
              history.push(
                `${newPlanPath(projectId, environmentId)}?edit=${plan.id}`,
              )
            }
          >
            Edit
          </Button>
          {!plan.isDraft && (
            <Button className='flex-fill' onClick={() => setIsStarting(true)}>
              Start a rollout
            </Button>
          )}
          <DropdownMenu aria-label={`More actions for ${plan.name}`}>
            <DropdownMenuItem
              onSelect={() =>
                history.push(
                  `${newPlanPath(projectId, environmentId)}?from=${plan.id}`,
                )
              }
            >
              Duplicate and edit
            </DropdownMenuItem>
            <DropdownMenuItem
              destructive
              disabled={using.length > 0}
              description={
                using.length > 0
                  ? `Used by ${using.length} ${
                      using.length === 1 ? 'rollout' : 'rollouts'
                    }`
                  : undefined
              }
              onSelect={() => setIsDeleting(true)}
            >
              Delete plan
            </DropdownMenuItem>
          </DropdownMenu>
        </div>
      </div>

      <div className='gr-detail'>
        <div className='gr-col gap-4'>
          <ContentCard background='white' title='Stages'>
            <StageTable stages={plan.stages} collapseAfter={5} />
          </ContentCard>
          <ContentCard
            background='white'
            title='Health'
            action={
              <BodyText size='sm' muted>
                {plan.provider ? `Provider: ${plan.provider}` : 'No provider'}
              </BodyText>
            }
          >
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
          <ContentCard background='white' title='Rollouts using this plan'>
            {using.length === 0 ? (
              <BodyText size='sm' muted>
                No rollouts use this plan yet.
              </BodyText>
            ) : (
              using.map((r) => (
                <Link
                  key={r.id}
                  to={rolloutPath(projectId, environmentId, r.id)}
                  className='d-flex align-items-center justify-content-between gap-3 py-2 border-bottom text-default'
                >
                  <div className='gr-col'>
                    <BodyText size='sm' weight='semibold'>
                      {r.feature}
                    </BodyText>
                    <BodyText size='xs' muted>
                      {stageProgress(r, plan)}
                    </BodyText>
                  </div>
                  <StatusChip status={r.status} />
                </Link>
              ))
            )}
            <BodyText size='xs' muted>
              Editing this plan only changes rollouts you start after the edit.
            </BodyText>
          </ContentCard>
        </div>
        <ContentCard background='white' title='About'>
          <AboutList
            items={[
              { label: 'Author', value: plan.author },
              { label: 'Environment', value: 'Development' },
              { label: 'Created', value: plan.createdAt },
              { label: 'Last edited', value: plan.updatedAt },
            ]}
          />
        </ContentCard>
      </div>

      <ConfirmModal
        open={isDeleting}
        onOpenChange={setIsDeleting}
        title='Delete plan?'
        body={`This permanently deletes ${plan.name}. You can't undo this.`}
        confirmLabel='Delete plan'
        destructive
        onConfirm={async () => {
          await deletePlan({ id: plan.id }).unwrap()
          history.push(listPath)
        }}
      />
      <StartRolloutDialog
        open={isStarting}
        onOpenChange={(open) => !open && setIsStarting(false)}
        plans={plans}
        initialPlanId={plan.id}
        onStarted={(r) =>
          history.push(rolloutPath(projectId, environmentId, r.id))
        }
      />
    </div>
  )
}

export default GradualRolloutPlanPage
