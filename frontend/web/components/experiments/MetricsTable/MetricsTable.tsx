import { FC } from 'react'
import { Link, useHistory } from 'react-router-dom'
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
  getMetricUrl: (metric: Metric) => string
  onEdit: (metric: Metric) => void
  onDelete: (metric: Metric) => void
}

const MetricsTable: FC<MetricsTableProps> = ({
  getMetricUrl,
  metrics,
  onDelete,
  onEdit,
}) => {
  const history = useHistory()
  return (
    <table className='metrics-table border'>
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
            onClick={() => history.push(getMetricUrl(metric))}
          >
            <td>
              <Link
                className='metrics-table__name'
                to={getMetricUrl(metric)}
                onClick={(e) => e.stopPropagation()}
              >
                {metric.name}
              </Link>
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
