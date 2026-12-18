import { useCallback } from 'react'
import { useDeleteMetricMutation } from 'common/services/useMetric'
import { Metric } from 'common/types/responses'

type UseDeleteMetricConfirmOptions = {
  environmentId: string
  onDeleted?: () => void
}

const useDeleteMetricConfirm = ({
  environmentId,
  onDeleted,
}: UseDeleteMetricConfirmOptions) => {
  const [deleteMetric] = useDeleteMetricMutation()

  return useCallback(
    (metric: Metric) => {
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
            onDeleted?.()
          } catch (e: any) {
            toast(e?.data?.detail || 'Failed to delete metric', 'danger')
          }
        },
        title: 'Delete Metric',
        yesText: 'Delete',
      })
    },
    [deleteMetric, environmentId, onDeleted],
  )
}

export default useDeleteMetricConfirm
