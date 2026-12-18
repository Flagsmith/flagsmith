import { FC } from 'react'
import { Metric } from 'common/types/responses'
import { useUpdateMetricMutation } from 'common/services/useMetric'
import CreateMetricForm from './CreateMetricForm'
import {
  buildMetricPayload,
  DEFAULT_METRIC_DEFINITION_VERSION,
  metricToFormState,
  MetricFormState,
} from './CreateMetricForm/utils'

type EditMetricInModalProps = {
  environmentId: string
  metric: Metric
  onClose: () => void
}

const EditMetricInModal: FC<EditMetricInModalProps> = ({
  environmentId,
  metric,
  onClose,
}) => {
  const [updateMetric, { isLoading: isSaving }] = useUpdateMetricMutation()

  const handleSubmit = async (state: MetricFormState) => {
    try {
      await updateMetric({
        body: buildMetricPayload(state, DEFAULT_METRIC_DEFINITION_VERSION),
        environmentId,
        metricId: metric.id,
      }).unwrap()
      toast('Metric updated successfully')
      onClose()
    } catch {
      toast('Failed to update metric', 'danger')
    }
  }

  return (
    <CreateMetricForm
      key={metric.id}
      initialState={metricToFormState(metric)}
      isSaving={isSaving}
      submitLabel='Save changes'
      onCancel={onClose}
      onSubmit={handleSubmit}
    />
  )
}

export default EditMetricInModal
