import { FC, useState } from 'react'
import cn from 'classnames'
import Button from 'components/base/forms/Button'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import { BodyText } from 'components/base/typography'
import { PlanStage } from './types'
import { stageAudience, stageDurations, totalDays } from './utils'

type StageTableProps = {
  stages: PlanStage[]
  // Highlights the stage a rollout is in
  currentStage?: number
  // Long plans show the first few stages and a "Show more" link
  collapseAfter?: number
  // Two-line rows for narrow spaces such as the plan preview
  compact?: boolean
}

const StageTable: FC<StageTableProps> = ({
  collapseAfter,
  compact,
  currentStage,
  stages,
}) => {
  const [expanded, setExpanded] = useState(false)
  const durations = stageDurations(stages)
  const isLong = !!collapseAfter && stages.length > collapseAfter
  const visible = isLong && !expanded ? stages.slice(0, collapseAfter) : stages

  const toggle = isLong && (
    <Button
      theme='text'
      size='small'
      onClick={() => setExpanded((value) => !value)}
    >
      {expanded
        ? 'Show fewer stages'
        : `Show ${stages.length - (collapseAfter ?? 0)} more stages`}
    </Button>
  )

  if (compact) {
    return (
      <div className='bg-surface-subtle rounded-lg p-2'>
        <ol className='list-unstyled m-0'>
          {visible.map((stage, index) => (
            <li key={index} className='gr-col gap-1 px-2 py-2 border-bottom'>
              <div className='d-flex justify-content-between gap-2'>
                <BodyText size='sm' weight='semibold'>
                  Stage {index + 1}
                </BodyText>
                <BodyText size='xs' muted>
                  {durations[index]}
                </BodyText>
              </div>
              <BodyText size='xs' muted>
                {stageAudience(stage)}
              </BodyText>
            </li>
          ))}
        </ol>
        {toggle && <div className='px-2 pt-2'>{toggle}</div>}
      </div>
    )
  }

  return (
    <div className='bg-surface-subtle rounded-lg p-2'>
      <Table variant='ghost' layout='fixed'>
        <TableHeader>
          <TableRow>
            <TableColumnHeader className='py-2 px-3'>Stage</TableColumnHeader>
            <TableColumnHeader className='py-2 px-3'>
              Audience
            </TableColumnHeader>
            <TableColumnHeader className='py-2 px-3'>
              Duration
            </TableColumnHeader>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((stage, index) => {
            const isCurrent = index === currentStage
            return (
              <TableRow
                key={index}
                aria-current={isCurrent ? 'step' : undefined}
                className={cn({
                  'bg-surface-action-subtle text-action': isCurrent,
                })}
              >
                <TableCell>
                  <BodyText
                    size='sm'
                    weight={isCurrent ? 'semibold' : undefined}
                  >
                    Stage {index + 1}
                  </BodyText>
                </TableCell>
                <TableCell>
                  <BodyText size='sm'>{stageAudience(stage)}</BodyText>
                </TableCell>
                <TableCell>
                  <BodyText size='sm'>{durations[index]}</BodyText>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      {isLong && (
        <div className='d-flex align-items-center justify-content-between px-3 pt-2'>
          {toggle}
          <BodyText size='xs' muted>
            {stages.length} stages, about {totalDays(stages)} days in total
          </BodyText>
        </div>
      )}
    </div>
  )
}

export default StageTable
