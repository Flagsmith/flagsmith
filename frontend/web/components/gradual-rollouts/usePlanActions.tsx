import { useState } from 'react'
import { useHistory } from 'react-router-dom'
import { ConfirmModal } from 'components/base/Modal'
import { useRouteContext } from 'components/providers/RouteContext'
import { useDeletePlanMutation } from 'common/services/useGradualRollouts'
import { PlanMenuActions } from './PlanMenu'
import StartRolloutDialog from './StartRolloutDialog'
import { newPlanPath, planPath, rolloutPath } from './routes'
import { RolloutPlan } from './types'
import { byRecentUse } from './utils'

// What a plan's menu does, plus the dialogs it opens. Shared by the
// recently used row and the plans page so both behave the same.
const usePlanActions = (plans: RolloutPlan[]) => {
  const { environmentId = '', projectId = 0 } = useRouteContext()
  const history = useHistory()
  // undefined: closed. null: open with no plan picked yet.
  const [starting, setStarting] = useState<RolloutPlan | null | undefined>()
  const [deleting, setDeleting] = useState<RolloutPlan | null>(null)
  const [deletePlan] = useDeletePlanMutation()
  const wizard = newPlanPath(projectId, environmentId)

  const actions: PlanMenuActions = {
    onDelete: setDeleting,
    onDuplicate: (plan) => history.push(`${wizard}?from=${plan.id}`),
    onEdit: (plan) => history.push(`${wizard}?edit=${plan.id}`),
    onStart: setStarting,
    onView: (plan) => history.push(planPath(projectId, environmentId, plan.id)),
  }

  const dialogs = (
    <>
      <StartRolloutDialog
        open={starting !== undefined}
        onOpenChange={(open) => !open && setStarting(undefined)}
        // Most recently used first, so it's the default pick
        plans={byRecentUse(plans)}
        initialPlanId={starting?.id}
        onStarted={(r) =>
          history.push(rolloutPath(projectId, environmentId, r.id))
        }
      />
      <ConfirmModal
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title='Delete plan?'
        body={`This permanently deletes ${deleting?.name}. You can't undo this.`}
        confirmLabel='Delete plan'
        destructive
        onConfirm={async () => {
          if (deleting) await deletePlan({ id: deleting.id }).unwrap()
        }}
      />
    </>
  )

  return { actions, dialogs, startRollout: () => setStarting(null) }
}

export default usePlanActions
