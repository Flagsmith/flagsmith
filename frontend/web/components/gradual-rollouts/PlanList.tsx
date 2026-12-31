import { FC } from 'react'
import Chip from 'components/base/Chip'
import StatusBadge from 'components/base/StatusBadge'
import BareButton from 'components/base/forms/BareButton'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import { BodyText } from 'components/base/typography'
import PlanMenu, { PlanMenuActions } from './PlanMenu'
import { RolloutPlan } from './types'
import { formatDay, planSummary } from './utils'
import useElementWidth from './useElementWidth'

type PlanListProps = PlanMenuActions & {
  plans: RolloutPlan[]
  usesOf: (plan: RolloutPlan) => number
}

// Below this width the columns stop fitting and rows become cards
const CARD_WIDTH = 720

const usedLabel = (uses: number) =>
  uses ? `${uses} ${uses === 1 ? 'rollout' : 'rollouts'}` : 'None'

const Tags: FC<{ plan: RolloutPlan }> = ({ plan }) =>
  plan.isDraft || plan.tags.length ? (
    <div className='d-flex flex-wrap gap-1'>
      {plan.isDraft && <StatusBadge tone='neutral'>Draft</StatusBadge>}
      {plan.tags.map((tag) => (
        <Chip key={tag} size='sm' variant='accent'>
          {tag}
        </Chip>
      ))}
    </div>
  ) : null

const PlanList: FC<PlanListProps> = ({ plans, usesOf, ...actions }) => {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  const asCards = width > 0 && width < CARD_WIDTH

  return (
    <div ref={ref}>
      {asCards ? (
        <div className='border bg-surface-default rounded-lg overflow-hidden'>
          {plans.map((plan) => (
            <div
              key={plan.id}
              className='cursor-pointer gr-col gap-2 p-3 border-bottom'
              onClick={() => actions.onView(plan)}
            >
              <div className='d-flex align-items-center justify-content-between gap-2'>
                <BodyText weight='semibold'>{plan.name}</BodyText>
                <PlanMenu plan={plan} uses={usesOf(plan)} {...actions} />
              </div>
              <BodyText size='sm' muted>
                {planSummary(plan)}
              </BodyText>
              <BodyText size='xs' muted>
                Running on {usedLabel(usesOf(plan)).toLowerCase()} · last used{' '}
                {formatDay(plan.lastUsedAt)}
              </BodyText>
              <Tags plan={plan} />
            </div>
          ))}
        </div>
      ) : (
        <Table highlightRowOnHover>
          <TableHeader>
            <TableRow>
              <TableColumnHeader className='py-2 px-3'>Plan</TableColumnHeader>
              <TableColumnHeader className='py-2 px-3'>
                Stages
              </TableColumnHeader>
              <TableColumnHeader className='py-2 px-3'>
                Running on
              </TableColumnHeader>
              <TableColumnHeader className='py-2 px-3'>
                Last used
              </TableColumnHeader>
              <TableColumnHeader className='py-2 px-3'>
                <span className='visually-hidden'>Actions</span>
              </TableColumnHeader>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.map((plan) => (
              <TableRow
                key={plan.id}
                className='cursor-pointer'
                onClick={() => actions.onView(plan)}
              >
                <TableCell>
                  <div className='gr-col gap-1'>
                    <BareButton
                      className='text-start text-default'
                      onClick={(e) => {
                        e.stopPropagation()
                        actions.onView(plan)
                      }}
                    >
                      <BodyText size='sm' weight='semibold' inline>
                        {plan.name}
                      </BodyText>
                    </BareButton>
                    <Tags plan={plan} />
                  </div>
                </TableCell>
                <TableCell>
                  <BodyText size='sm' muted>
                    {planSummary(plan)}
                  </BodyText>
                </TableCell>
                <TableCell>
                  <BodyText size='sm'>{usedLabel(usesOf(plan))}</BodyText>
                </TableCell>
                <TableCell>
                  <BodyText size='sm' muted>
                    {formatDay(plan.lastUsedAt)}
                  </BodyText>
                </TableCell>
                <TableCell className='text-end'>
                  <PlanMenu plan={plan} uses={usesOf(plan)} {...actions} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}

export default PlanList
