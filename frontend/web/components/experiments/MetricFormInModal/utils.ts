import { Req } from 'common/types/requests'
import { getApiErrorMessage } from 'common/utils/apiErrorMessage'
import { Metric } from 'common/types/responses'
import {
  buildMetricPayload,
  DEFAULT_METRIC_DEFINITION_VERSION,
  MetricFormState,
} from 'components/experiments/CreateMetricForm/utils'

type SubmitMetricFormOptions = {
  environmentId: string
  metric?: Metric
  state: MetricFormState
  createMetric: (req: Req['createMetric']) => Promise<Metric>
  updateMetric: (req: Req['updateMetric']) => Promise<Metric>
  onSaved: (metric: Metric) => void
}

export const submitMetricForm = async ({
  createMetric,
  environmentId,
  metric,
  onSaved,
  state,
  updateMetric,
}: SubmitMetricFormOptions): Promise<void> => {
  const body = buildMetricPayload(state, DEFAULT_METRIC_DEFINITION_VERSION)
  try {
    const saved = metric
      ? await updateMetric({ body, environmentId, metricId: metric.id })
      : await createMetric({ body, environmentId })
    toast(
      metric ? 'Metric updated successfully' : 'Metric created successfully',
    )
    onSaved(saved)
  } catch (error) {
    toast(
      getApiErrorMessage(
        error,
        metric ? 'Failed to update metric' : 'Failed to create metric',
      ),
      'danger',
    )
  }
}
