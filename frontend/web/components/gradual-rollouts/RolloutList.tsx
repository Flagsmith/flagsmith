import { FC, MouseEvent } from 'react'
import DropdownMenu, { DropdownMenuItem } from 'components/base/DropdownMenu'
import BareButton from 'components/base/forms/BareButton'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import ProgressBar from 'components/base/ProgressBar'
import { BodyText } from 'components/base/typography'
import StatusChip from './StatusChip'
import useElementWidth from './useElementWidth'
import { Rollout, RolloutPlan } from './types'
import { filledSegments, nextStep, stageProgress } from './utils'
import './GradualRollouts.scss'

type RolloutListProps = {
  rollouts: Rollout[]
  plans: RolloutPlan[]
  onOpen: (rollout: Rollout) => void
  onTogglePause: (rollout: Rollout) => void
  onCancel: (rollout: Rollout) => void
}

const stopRowClick = (e: MouseEvent) => e.stopPropagation()

// One line under the progress bar. Skips what the status badge already says.
const cardDetail = (rollout: Rollout, plan: RolloutPlan | undefined) => {
  if (rollout.status === 'scheduled') return nextStep(rollout)
  const progress = stageProgress(rollout, plan)
  return rollout.status === 'running' && rollout.nextStageAt
    ? `${progress} · ${nextStep(rollout).toLowerCase()}`
    : progress
}

const RolloutList: FC<RolloutListProps> = ({
  onCancel,
  onOpen,
  onTogglePause,
  plans,
  rollouts,
}) => {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  // Cards once the columns stop fitting, whatever the viewport
  const asCards = width > 0 && width < 720
  const planOf = (rollout: Rollout) =>
    plans.find((plan) => plan.id === rollout.planId)

  const menu = (rollout: Rollout) => (
    <div onClick={stopRowClick}>
      <DropdownMenu aria-label={`Actions for ${rollout.feature}`}>
        <DropdownMenuItem onSelect={() => onOpen(rollout)}>
          View details
        </DropdownMenuItem>
        {(rollout.status === 'running' || rollout.status === 'paused') && (
          <DropdownMenuItem onSelect={() => onTogglePause(rollout)}>
            {rollout.status === 'paused' ? 'Resume rollout' : 'Pause rollout'}
          </DropdownMenuItem>
        )}
        {rollout.status !== 'completed' && rollout.status !== 'cancelled' && (
          <DropdownMenuItem destructive onSelect={() => onCancel(rollout)}>
            Cancel rollout
          </DropdownMenuItem>
        )}
      </DropdownMenu>
    </div>
  )

  const progress = (rollout: Rollout) => {
    const plan = planOf(rollout)
    const count = plan?.stages.length ?? 1
    return (
      <div className='gr-col gap-1'>
        <ProgressBar
          size='sm'
          segments={count}
          value={filledSegments(rollout) / count}
          label={`${rollout.feature} progress`}
        />
        <BodyText size='xs' muted>
          {stageProgress(rollout, plan)}
        </BodyText>
      </div>
    )
  }

  if (asCards) {
    return (
      // The DS Table has no stacked layout yet, so narrow lists get cards
      <div
        ref={ref}
        className='border bg-surface-default rounded-lg overflow-hidden'
      >
        {rollouts.map((rollout) => (
          <div
            key={rollout.id}
            className='cursor-pointer gr-col gap-3 p-3 border-bottom'
            onClick={() => onOpen(rollout)}
          >
            {/* What it is: feature and plan, kept tight */}
            <div className='gr-col'>
              <div className='d-flex align-items-center justify-content-between gap-2'>
                <BodyText weight='semibold'>{rollout.feature}</BodyText>
                <div className='d-flex align-items-center gap-1'>
                  <StatusChip status={rollout.status} />
                  {menu(rollout)}
                </div>
              </div>
              <BodyText size='sm' muted>
                {planOf(rollout)?.name}
              </BodyText>
            </div>
            {/* Where it is: progress and what happens next, on one line */}
            <div className='gr-col gap-1'>
              <ProgressBar
                size='sm'
                segments={planOf(rollout)?.stages.length ?? 1}
                value={
                  filledSegments(rollout) /
                  (planOf(rollout)?.stages.length ?? 1)
                }
                label={`${rollout.feature} progress`}
              />
              <BodyText size='xs' muted>
                {cardDetail(rollout, planOf(rollout))}
              </BodyText>
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div ref={ref}>
      <Table highlightRowOnHover>
        <TableHeader>
          <TableRow>
            <TableColumnHeader className='py-2 px-3'>Feature</TableColumnHeader>
            <TableColumnHeader className='py-2 px-3'>Plan</TableColumnHeader>
            <TableColumnHeader className='py-2 px-3'>
              Progress
            </TableColumnHeader>
            <TableColumnHeader className='py-2 px-3'>Status</TableColumnHeader>
            {/* Next step drops first when space runs out */}
            <TableColumnHeader className='py-2 px-3 d-none d-xl-table-cell'>
              Next step
            </TableColumnHeader>
            <TableColumnHeader className='py-2 px-3'>
              <span className='visually-hidden'>Actions</span>
            </TableColumnHeader>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rollouts.map((rollout) => (
            <TableRow
              key={rollout.id}
              className='cursor-pointer'
              onClick={() => onOpen(rollout)}
            >
              <TableCell>
                <BareButton
                  className='text-start text-default'
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpen(rollout)
                  }}
                >
                  <BodyText size='sm' weight='semibold' inline>
                    {rollout.feature}
                  </BodyText>
                </BareButton>
              </TableCell>
              <TableCell>
                <BodyText size='sm'>{planOf(rollout)?.name}</BodyText>
              </TableCell>
              <TableCell className='gr-rollouts__progress'>
                {progress(rollout)}
              </TableCell>
              <TableCell>
                <StatusChip status={rollout.status} />
              </TableCell>
              <TableCell className='d-none d-xl-table-cell'>
                <BodyText size='sm' muted>
                  {nextStep(rollout)}
                </BodyText>
              </TableCell>
              <TableCell className='text-end'>{menu(rollout)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export default RolloutList
