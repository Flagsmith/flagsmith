import { FC, MouseEvent } from 'react'
import DropdownMenu, { DropdownMenuItem } from 'components/base/DropdownMenu'
import { RolloutPlan } from './types'

export type PlanMenuActions = {
  onView: (plan: RolloutPlan) => void
  onStart: (plan: RolloutPlan) => void
  onDuplicate: (plan: RolloutPlan) => void
  onEdit: (plan: RolloutPlan) => void
  onDelete: (plan: RolloutPlan) => void
}

type PlanMenuProps = PlanMenuActions & {
  plan: RolloutPlan
  // Rollouts still running on the plan; a plan in use can't be deleted
  uses: number
}

const stop = (e: MouseEvent) => e.stopPropagation()

// One menu for a plan, wherever it's listed: card, table row or card row
const PlanMenu: FC<PlanMenuProps> = ({
  onDelete,
  onDuplicate,
  onEdit,
  onStart,
  onView,
  plan,
  uses,
}) => (
  <div onClick={stop}>
    <DropdownMenu aria-label={`Actions for ${plan.name}`}>
      <DropdownMenuItem onSelect={() => onView(plan)}>
        View details
      </DropdownMenuItem>
      {!plan.isDraft && (
        <DropdownMenuItem onSelect={() => onStart(plan)}>
          Start a rollout
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={() => onDuplicate(plan)}>
        Duplicate and edit
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => onEdit(plan)}>Edit</DropdownMenuItem>
      <DropdownMenuItem
        destructive
        disabled={uses > 0}
        description={
          uses > 0
            ? `Used by ${uses} ${uses === 1 ? 'rollout' : 'rollouts'}`
            : undefined
        }
        onSelect={() => onDelete(plan)}
      >
        Delete
      </DropdownMenuItem>
    </DropdownMenu>
  </div>
)

export default PlanMenu
