import { FC, useMemo, useState } from 'react'
import { Link, useHistory } from 'react-router-dom'
import Button from 'components/base/forms/Button'
import { BodyText, HeadingText } from 'components/base/typography'
import ExperimentsListControls from 'components/experiments/ExperimentsListControls'
import Icon from 'components/icons/Icon'
import Loader from 'components/Loader'
import { useRouteContext } from 'components/providers/RouteContext'
import {
  useGetPlansQuery,
  useGetRolloutsQuery,
} from 'common/services/useGradualRollouts'
import PlanList from 'components/gradual-rollouts/PlanList'
import usePlanActions from 'components/gradual-rollouts/usePlanActions'
import { newPlanPath, rolloutsPath } from 'components/gradual-rollouts/routes'
import { RolloutPlan } from 'components/gradual-rollouts/types'
import { activeUses, byRecentUse } from 'components/gradual-rollouts/utils'
import 'components/gradual-rollouts/GradualRollouts.scss'

type PlanFilter = 'all' | 'in-use' | 'unused' | 'drafts'

const FILTER_LABELS: Record<PlanFilter, string> = {
  'all': 'All',
  'drafts': 'Drafts',
  'in-use': 'In use',
  'unused': 'Not in use',
}

const FILTERS: PlanFilter[] = ['all', 'in-use', 'unused', 'drafts']

const GradualRolloutPlansPage: FC = () => {
  const { environmentId = '', projectId = 0 } = useRouteContext()
  const history = useHistory()
  const { data: plans = [], isLoading } = useGetPlansQuery()
  const { data: rollouts = [] } = useGetRolloutsQuery()
  const { actions, dialogs } = usePlanActions(plans)
  const [filter, setFilter] = useState<PlanFilter>('all')
  const [search, setSearch] = useState('')

  const usesOf = (plan: RolloutPlan) => activeUses(plan, rollouts)
  const matches = (plan: RolloutPlan, tab: PlanFilter) => {
    if (tab === 'drafts') return plan.isDraft
    if (tab === 'in-use') return usesOf(plan) > 0
    if (tab === 'unused') return !plan.isDraft && usesOf(plan) === 0
    return true
  }

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return byRecentUse(plans)
      .filter((plan) => matches(plan, filter))
      .filter(
        (plan) =>
          plan.name.toLowerCase().includes(term) ||
          plan.tags.some((tag) => tag.includes(term)),
      )
    // matches reads rollouts through usesOf
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, rollouts, filter, search])

  const tabLabel = (tab: PlanFilter) => {
    const count = plans.filter((plan) => matches(plan, tab)).length
    return count ? `${FILTER_LABELS[tab]} (${count})` : FILTER_LABELS[tab]
  }

  if (isLoading) {
    return (
      <div className='text-center py-5'>
        <Loader />
      </div>
    )
  }

  return (
    <div className='gr-page'>
      <div className='d-flex align-items-center gap-1 mb-4'>
        <Link
          to={rolloutsPath(projectId, environmentId)}
          className='text-action'
        >
          <BodyText size='sm' inline>
            Gradual rollouts
          </BodyText>
        </Link>
        <BodyText size='sm' inline muted>
          / Plans
        </BodyText>
      </div>
      <div className='gr-col flex-md-row align-items-md-center justify-content-between gap-3 mb-4'>
        <div className='gr-col gap-1'>
          <HeadingText level={1} size='lg'>
            Plans
          </HeadingText>
          <BodyText muted>
            Reusable release plans. Start a rollout from any plan that isn't a
            draft.
          </BodyText>
        </div>
        <Button
          onClick={() => history.push(newPlanPath(projectId, environmentId))}
        >
          Create plan
        </Button>
      </div>
      <ExperimentsListControls<PlanFilter>
        tabs={FILTERS.map((value) => ({ label: tabLabel(value), value }))}
        activeTab={filter}
        onTabChange={setFilter}
        searchInput={search}
        onSearchChange={setSearch}
        searchPlaceholder='Search plans or tags...'
      />
      {visible.length ? (
        <PlanList plans={visible} usesOf={usesOf} {...actions} />
      ) : (
        <BodyText muted className='py-4 text-center'>
          <Icon name='search' width={16} /> No plans match your filters.
        </BodyText>
      )}
      {dialogs}
    </div>
  )
}

export default GradualRolloutPlansPage
