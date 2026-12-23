import { FC } from 'react'
import { Metric } from 'common/types/responses'
import {
  useCreateMetricMutation,
  useUpdateMetricMutation,
} from 'common/services/useMetric'
import CreateMetricForm from 'components/experiments/CreateMetricForm'
import {
  DEFAULT_METRIC_FORM_STATE,
  MetricFormState,
  metricToFormState,
} from 'components/experiments/CreateMetricForm/utils'
import { submitMetricForm } from './utils'

type MetricFormInModalProps = {
  environmentId: string
  metric?: Metric
  onClose: () => void
  onSaved?: (metric: Metric) => void
}

const MetricFormInModal: FC<MetricFormInModalProps> = ({
  environmentId,
  metric,
  onClose,
  onSaved,
}) => {
  const [createMetric, { isLoading: isCreating }] = useCreateMetricMutation()
  const [updateMetric, { isLoading: isUpdating }] = useUpdateMetricMutation()

  const handleSubmit = (state: MetricFormState) =>
    submitMetricForm({
      createMetric: (req) => createMetric(req).unwrap(),
      environmentId,
      metric,
      onSaved: (saved) => {
        onClose()
        onSaved?.(saved)
      },
      state,
      updateMetric: (req) => updateMetric(req).unwrap(),
    })

  return (
    <CreateMetricForm
      key={metric?.id}
      initialState={
        metric ? metricToFormState(metric) : DEFAULT_METRIC_FORM_STATE
      }
      isSaving={isCreating || isUpdating}
      submitLabel={metric ? 'Save changes' : undefined}
      onCancel={onClose}
      onSubmit={handleSubmit}
    />
  )
}

export default MetricFormInModal
