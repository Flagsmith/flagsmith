import { FC } from 'react'
import FieldLabel from 'components/base/forms/FieldLabel'
import List from './components/List'
import {
  BREAKDOWN_DIMENSIONS,
  BreakdownDimension,
  BreakdownRow,
  BreakdownStatus,
} from './utils'
import './UsageBreakdown.scss'
import InlinePillToggle from 'components/base/forms/InlinePillToggle'

export type UsageBreakdownProps = {
  dimension: BreakdownDimension
  onChangeDimension: (dimension: BreakdownDimension) => void
  rows: BreakdownRow[]
  scope?: string
  status?: BreakdownStatus
  onRetry?: () => void
}

const UsageBreakdown: FC<UsageBreakdownProps> = ({
  dimension,
  onChangeDimension,
  onRetry,
  rows,
  scope,
  status,
}) => (
  <div className='p-4 mt-3 border border-default rounded-lg bg-surface-default'>
    <div className='d-flex align-items-end justify-content-between gap-3 mb-3'>
      <div>
        <strong>Where the usage came from</strong>
        {scope && <div className='fs-captionSmall text-secondary'>{scope}</div>}
      </div>
      <div className='usage-breakdown__dimension'>
        <FieldLabel id='usage-breakdown-dimension'>Break down by</FieldLabel>
        <InlinePillToggle
          aria-labelledby='usage-breakdown-dimension'
          options={BREAKDOWN_DIMENSIONS}
          value={dimension}
          onChange={onChangeDimension}
        />
      </div>
    </div>

    <List rows={rows} status={status} onRetry={onRetry} />
  </div>
)

export default UsageBreakdown
