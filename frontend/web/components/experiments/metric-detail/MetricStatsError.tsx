import { FC } from 'react'
import { useHistory } from 'react-router-dom'
import { MetricStatsErrorCode } from 'common/types/responses'
import Button from 'components/base/forms/Button'
import EmptyState from 'components/EmptyState'

type MetricStatsErrorProps = {
  code: MetricStatsErrorCode | null
  settingsUrl: string
  onRetry: () => void
}

const MetricStatsError: FC<MetricStatsErrorProps> = ({
  code,
  onRetry,
  settingsUrl,
}) => {
  const history = useHistory()
  const manageConnection = (
    <Button onClick={() => history.push(settingsUrl)} size='small'>
      Manage connection
    </Button>
  )

  if (code === 'no_warehouse_connection') {
    return (
      <EmptyState
        action={manageConnection}
        description='Connect a warehouse to see event data for this metric.'
        icon='layers'
        title='No warehouse connected'
      />
    )
  }
  if (code === 'unsupported_warehouse') {
    return (
      <EmptyState
        action={manageConnection}
        description='Event data cannot be read from this warehouse connection.'
        icon='layers'
        title='Warehouse not supported'
      />
    )
  }
  return (
    <EmptyState
      onRetry={onRetry}
      status='error'
      title='We could not load event data'
    />
  )
}

export default MetricStatsError
