import { FC, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useDeleteMetricMutation } from 'common/services/useMetric'
import { Metric } from 'common/types/responses'
import Breadcrumb from 'components/Breadcrumb'
import Button from 'components/base/forms/Button'
import Chip from 'components/base/Chip'
import CenteredModal from 'components/base/CenteredModal'
import EditMetricInModal from 'components/experiments/EditMetricInModal'
import Icon from 'components/icons/Icon'
import { HeadingText } from 'components/base/typography'
import {
  getMetricAggregationLabel,
  getMetricDirectionLabel,
} from 'components/experiments/CreateMetricForm/utils'

type MetricDetailHeaderProps = {
  metric: Metric
  environmentId: string
  metricsPath: string
}

const MetricDetailHeader: FC<MetricDetailHeaderProps> = ({
  environmentId,
  metric,
  metricsPath,
}) => {
  const history = useHistory()
  const [deleteMetric] = useDeleteMetricMutation()
  const [isEditOpen, setIsEditOpen] = useState(false)

  const handleDelete = () => {
    openConfirm({
      body: (
        <div>
          Are you sure you want to delete <strong>{metric.name}</strong>? This
          cannot be undone.
        </div>
      ),
      destructive: true,
      onYes: async () => {
        try {
          await deleteMetric({ environmentId, metricId: metric.id }).unwrap()
          toast('Metric deleted')
          history.push(metricsPath)
        } catch (e: any) {
          toast(e?.data?.detail || 'Failed to delete metric', 'danger')
        }
      },
      title: 'Delete Metric',
      yesText: 'Delete',
    })
  }

  return (
    <div className='mb-4'>
      <Breadcrumb
        items={[{ title: 'Metrics', url: metricsPath }]}
        currentPage={metric.name}
      />
      <div className='flex-row justify-content-between align-items-center mt-2'>
        <div className='flex-row align-items-center gap-2'>
          <HeadingText level={1} size='lg' className='mb-0'>
            {metric.name}
          </HeadingText>
          <Chip size='sm'>{getMetricAggregationLabel(metric.aggregation)}</Chip>
          <Chip size='sm'>{getMetricDirectionLabel(metric.direction)}</Chip>
        </div>
        <div className='d-flex gap-2'>
          <Button
            id='metric-detail-edit'
            onClick={() => setIsEditOpen(true)}
            size='small'
            theme='secondary'
          >
            <Icon name='edit' width={16} />
            Edit
          </Button>
          <Button
            id='metric-detail-delete'
            onClick={handleDelete}
            size='small'
            theme='danger'
          >
            <Icon name='trash-2' width={16} />
            Delete
          </Button>
        </div>
      </div>
      <div className='fs-caption text-secondary mt-2'>
        event <code>{metric.definition.event}</code>
      </div>
      {metric.description && (
        <p className='text-secondary mb-0 mt-2'>{metric.description}</p>
      )}
      <CenteredModal
        isOpen={isEditOpen}
        title='Edit Metric'
        onClose={() => setIsEditOpen(false)}
      >
        <EditMetricInModal
          environmentId={environmentId}
          metric={metric}
          onClose={() => setIsEditOpen(false)}
        />
      </CenteredModal>
    </div>
  )
}

export default MetricDetailHeader
