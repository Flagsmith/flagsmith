import { submitMetricForm } from 'components/experiments/MetricFormInModal/utils'
import { MetricFormState } from 'components/experiments/CreateMetricForm/utils'
import { Metric } from 'common/types/responses'

const metric: Metric = {
  aggregation: 'sum',
  created_at: '2026-01-01T00:00:00Z',
  definition: { event: 'purchase', version: 1 },
  description: 'Revenue',
  direction: 'up',
  experiments: [],
  id: 5,
  name: 'Revenue',
  updated_at: '2026-01-01T00:00:00Z',
}

const state: MetricFormState = {
  aggregation: 'mean',
  description: ' Average order value ',
  direction: 'up',
  event: ' purchase ',
  name: ' Order value ',
}

const expectedBody = {
  aggregation: 'mean',
  definition: { event: 'purchase', version: 1 },
  description: 'Average order value',
  direction: 'up',
  name: 'Order value',
}

const mutations = () => ({
  createMetric: jest.fn().mockResolvedValue(metric),
  updateMetric: jest.fn().mockResolvedValue(metric),
})

beforeEach(() => {
  ;(global as { toast?: unknown }).toast = jest.fn()
})

describe('submitMetricForm', () => {
  it('creates the metric and reports it saved when no metric is given', async () => {
    // Given
    const { createMetric, updateMetric } = mutations()
    const onSaved = jest.fn()

    // When
    await submitMetricForm({
      createMetric,
      environmentId: 'env-key',
      onSaved,
      state,
      updateMetric,
    })

    // Then
    expect(createMetric).toHaveBeenCalledWith({
      body: expectedBody,
      environmentId: 'env-key',
    })
    expect(updateMetric).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith('Metric created successfully')
    expect(onSaved).toHaveBeenCalledWith(metric)
  })

  it('updates the given metric and reports it saved', async () => {
    // Given
    const { createMetric, updateMetric } = mutations()
    const onSaved = jest.fn()

    // When
    await submitMetricForm({
      createMetric,
      environmentId: 'env-key',
      metric,
      onSaved,
      state,
      updateMetric,
    })

    // Then
    expect(updateMetric).toHaveBeenCalledWith({
      body: expectedBody,
      environmentId: 'env-key',
      metricId: 5,
    })
    expect(createMetric).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith('Metric updated successfully')
    expect(onSaved).toHaveBeenCalledWith(metric)
  })

  it.each([
    [undefined, { status: 500 }, 'Failed to create metric'],
    [metric, { status: 500 }, 'Failed to update metric'],
    [
      undefined,
      { data: { name: ['A metric with this name exists.'] }, status: 400 },
      'A metric with this name exists.',
    ],
    [
      metric,
      { data: { detail: 'Metric not found.' }, status: 404 },
      'Metric not found.',
    ],
  ])(
    'warns and does not report a save when the request fails (metric: %j, error: %j)',
    async (existing, error, message) => {
      // Given
      const { createMetric, updateMetric } = mutations()
      createMetric.mockRejectedValue(error)
      updateMetric.mockRejectedValue(error)
      const onSaved = jest.fn()

      // When
      await submitMetricForm({
        createMetric,
        environmentId: 'env-key',
        metric: existing,
        onSaved,
        state,
        updateMetric,
      })

      // Then
      expect(toast).toHaveBeenCalledWith(message, 'danger')
      expect(onSaved).not.toHaveBeenCalled()
    },
  )
})
