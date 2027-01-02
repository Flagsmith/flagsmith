import { FC } from 'react'
import Chip from 'components/base/Chip'
import ContentCard from 'components/base/grid/ContentCard'
import { BodyText, HeadingText } from 'components/base/typography'
import {
  ACTION_LABELS,
  SEVERITIES,
  SEVERITY_LABELS,
} from 'components/gradual-rollouts/fixtures'
import StageTable from 'components/gradual-rollouts/StageTable'
import { totalDays } from 'components/gradual-rollouts/utils'
import { PlanDraft } from './steps'
import 'components/gradual-rollouts/GradualRollouts.scss'

// Live summary beside the form, so the plan is visible while it's edited
const PlanPreview: FC<{ draft: PlanDraft }> = ({ draft }) => (
  <aside className='gr-plan-preview'>
    <ContentCard background='white' title='Preview'>
      <div className='gr-col gap-1'>
        <HeadingText level={2} size='sm'>
          {draft.name.trim() || 'Untitled plan'}
        </HeadingText>
        <BodyText size='sm' muted>
          {draft.stages.length} stages, about {totalDays(draft.stages)} days in
          total
        </BodyText>
        {draft.tags.length > 0 && (
          <div className='d-flex flex-wrap gap-1 pt-1'>
            {draft.tags.map((t) => (
              <Chip key={t} size='sm' variant='accent'>
                {t}
              </Chip>
            ))}
          </div>
        )}
      </div>
      <StageTable stages={draft.stages} collapseAfter={5} compact />
      <div className='gr-col gap-1'>
        <BodyText size='sm' weight='semibold'>
          Health
        </BodyText>
        {draft.provider ? (
          SEVERITIES.map((s) => (
            <div key={s} className='d-flex justify-content-between gap-2'>
              <BodyText size='xs' muted>
                {SEVERITY_LABELS[s]}
              </BodyText>
              <BodyText size='xs'>{ACTION_LABELS[draft.rules[s]]}</BodyText>
            </div>
          ))
        ) : (
          <BodyText size='xs' muted>
            No provider yet
          </BodyText>
        )}
      </div>
    </ContentCard>
  </aside>
)

export default PlanPreview
