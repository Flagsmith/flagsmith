import { FC, KeyboardEvent } from 'react'
import IconButton from 'components/base/IconButton'
import moment from 'moment'
import { Metric } from 'common/types/responses'
import Icon from 'components/icons/Icon'
import {
  getMetricSubline,
  getMetricUsageLabel,
} from 'components/experiments/CreateMetricForm/utils'
import './MetricsTable.scss'

type MetricsTableProps = {
  metrics: Metric[]
  onSelect: (metric: Metric) => void
  onEdit: (metric: Metric) => void
  onDelete: (metric: Metric) => void
}

const MetricsTable: FC<MetricsTableProps> = ({
  metrics,
  onDelete,
  onEdit,
  onSelect,
}) => {
  const handleRowKeyDown =
    (metric: Metric) => (e: KeyboardEvent<HTMLTableRowElement>) => {
      if (e.target !== e.currentTarget) return
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onSelect(metric)
      }
    }

  return (
    <table className='metrics-table'>
      <thead>
        <tr>
          <th>Name</th>
          <th>Description</th>
          <th>Used in</th>
          <th>Last updated</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {metrics.map((metric) => (
          <tr
            key={metric.id}
            className='metrics-table__row metrics-table__row--clickable'
            onClick={() => onSelect(metric)}
            onKeyDown={handleRowKeyDown(metric)}
            role='link'
            tabIndex={0}
            aria-label={`View metric ${metric.name}`}
          >
            <td>
              <span className='metrics-table__name'>{metric.name}</span>
              <span className='metrics-table__subline'>
                <Icon
                  name='layers'
                  width={14}
                  className='metrics-table__subline-icon'
                />
                {getMetricSubline(metric)}
              </span>
            </td>
            <td className='text-muted'>{metric.description || '—'}</td>
            <td className='text-muted'>
              {getMetricUsageLabel(metric.experiments?.length ?? 0)}
            </td>
            <td className='text-muted'>
              {moment(metric.updated_at).fromNow()}
            </td>
            <td
              className='metrics-table__actions'
              onClick={(e) => e.stopPropagation()}
            >
              <div className='d-inline-flex gap-2'>
                <IconButton
                  variant='secondary'
                  size='medium'
                  aria-label={`Edit metric ${metric.name}`}
                  id={`metrics-table-edit-${metric.id}`}
                  onClick={() => onEdit(metric)}
                >
                  <Icon width={16} name='edit' />
                </IconButton>
                <IconButton
                  variant='secondary'
                  size='medium'
                  aria-label={`Delete metric ${metric.name}`}
                  id={`metrics-table-delete-${metric.id}`}
                  onClick={() => onDelete(metric)}
                >
                  <Icon width={16} name='trash-2' />
                </IconButton>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default MetricsTable
