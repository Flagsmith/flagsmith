import { FC } from 'react'
import Chip from 'components/base/Chip'
import StatusBadge from 'components/base/StatusBadge'
import ContentCard from 'components/base/grid/ContentCard'
import { BodyText } from 'components/base/typography'
import PlanMenu, { PlanMenuActions } from './PlanMenu'
import { RolloutPlan } from './types'
import { planSummary } from './utils'

type PlanCardProps = PlanMenuActions & {
  plan: RolloutPlan
  uses: number
}

const PlanCard: FC<PlanCardProps> = ({ plan, uses, ...actions }) => (
  <ContentCard
    compact
    background='white'
    title={plan.name}
    action={<PlanMenu plan={plan} uses={uses} {...actions} />}
  >
    <BodyText size='sm' muted>
      {planSummary(plan)}
    </BodyText>
    {(plan.isDraft || plan.tags.length > 0) && (
      <div className='d-flex flex-wrap gap-1'>
        {plan.isDraft && <StatusBadge tone='neutral'>Draft</StatusBadge>}
        {plan.tags.map((tag) => (
          <Chip key={tag} size='sm' variant='accent'>
            {tag}
          </Chip>
        ))}
      </div>
    )}
  </ContentCard>
)

export default PlanCard
