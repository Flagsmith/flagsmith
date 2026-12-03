import { openConfirm } from 'components/modals/base/Modal'
import { FC } from 'react'
import IconButton from 'components/base/IconButton'
import {
  PostgresConfig,
  WarehouseConnection,
  WarehouseConnectionStatus,
  WarehouseType,
} from 'common/types/responses'
import ColorSwatch from 'components/ColorSwatch'
import Tooltip from 'components/Tooltip'
import Icon from 'components/icons/Icon'
import Button from 'components/base/forms/Button'
import Utils from 'common/utils/utils'
import WarehouseEventCodeHelp from './WarehouseEventCodeHelp'
import WarehouseSetupSqlHelp from './WarehouseSetupSqlHelp'
import { CLICKHOUSE_DEFAULTS } from './clickhouseConfig'
import {
  CLICKHOUSE_SETUP_SQL_LABEL,
  getClickHouseSetupSql,
} from './clickhouseSetupSql'
import {
  DATABRICKS_SETUP_SQL_LABEL,
  getDatabricksSetupSql,
} from './databricksSetupSql'
import {
  getPostgresSetupSql,
  POSTGRES_SETUP_SQL_LABEL,
} from './postgresSetupSql'
import {
  getSnowflakeSetupSql,
  SNOWFLAKE_SETUP_SQL_LABEL,
} from './snowflakeSetupSql'
import WarehouseStats from './WarehouseStats'
import {
  isFlagsmithDatabaseConnection,
  shouldShowSendFirstEvent,
} from './warehouseTypes'

type WarehouseConnectionCardProps = {
  connection: WarehouseConnection
  onDelete: () => void
  onEdit?: () => void
  onSendTestEvent: () => void
  onTestConnection?: () => void
  isSendingTestEvent: boolean
  isLoadingStats?: boolean
}

const STATUS_COLOUR: Record<WarehouseConnectionStatus, string> = {
  connected: '#27AE60',
  created: '#F2C94C',
  errored: '#EB5757',
  pending_connection: '#F2C94C',
}

const STATUS_LABEL: Record<WarehouseConnectionStatus, string> = {
  connected: 'Connected',
  created: 'Created',
  errored: 'Errored',
  pending_connection: 'Pending Connection',
}

const TYPE_LABEL: Partial<Record<WarehouseType, string>> = {
  clickhouse: 'ClickHouse',
  databricks: 'Databricks',
  postgres: 'PostgreSQL',
  snowflake: 'Snowflake',
}

const getTypeLabel = (connection: WarehouseConnection): string | null => {
  if (isFlagsmithDatabaseConnection(connection)) {
    return 'Flagsmith database (PostgreSQL)'
  }
  if (connection.warehouse_type === 'flagsmith') return null
  return TYPE_LABEL[connection.warehouse_type] ?? connection.warehouse_type
}

const WarehouseConnectionCard: FC<WarehouseConnectionCardProps> = ({
  connection,
  isLoadingStats,
  isSendingTestEvent,
  onDelete,
  onEdit,
  onSendTestEvent,
  onTestConnection,
}) => {
  const typeLabel = getTypeLabel(connection)

  const isConnected = connection.status === 'connected'
  const showSendFirstEvent = shouldShowSendFirstEvent(
    connection,
    !!Utils.isSaas(),
  )

  const handleDelete = () => {
    openConfirm({
      body: 'Are you sure you want to remove this warehouse connection?',
      onYes: onDelete,
      title: 'Remove Warehouse Connection',
    })
  }

  return (
    <div className='d-flex flex-column px-3 py-3 border rounded'>
      <div className='d-flex flex-row align-items-center justify-content-between'>
        <div className='d-flex flex-column'>
          <div className='d-flex flex-row align-items-center gap-2'>
            <span className='font-weight-medium'>{connection.name}</span>
            <Tooltip
              title={
                <span
                  className='d-inline-flex'
                  data-test={`warehouse-connection-status-${connection.status}`}
                >
                  <ColorSwatch
                    color={STATUS_COLOUR[connection.status]}
                    size='sm'
                    shape='circle'
                  />
                </span>
              }
              place='top'
            >
              {connection.status === 'errored' && connection.status_detail
                ? `${STATUS_LABEL[connection.status]}: ${
                    connection.status_detail
                  }`
                : STATUS_LABEL[connection.status]}
            </Tooltip>
          </div>
          {typeLabel && (
            <span className='fst-italic text-muted' style={{ fontSize: 13 }}>
              {typeLabel}
              {connection.config &&
                'account_identifier' in connection.config &&
                connection.config.account_identifier &&
                `: ${connection.config.account_identifier}`}
              {connection.config &&
                'host' in connection.config &&
                connection.config.host &&
                `: ${connection.config.host}`}
            </span>
          )}
        </div>
        <div className='d-flex flex-row align-items-center gap-2'>
          {onEdit && (
            <IconButton
              variant='secondary'
              size='small'
              aria-label='Edit connection'
              id='warehouse-connection-edit'
              onClick={onEdit}
            >
              <Icon width={16} name='edit' />
            </IconButton>
          )}
          <IconButton
            variant='secondary'
            size='small'
            aria-label='Delete connection'
            id='warehouse-connection-delete'
            onClick={handleDelete}
          >
            <Icon width={16} name='trash-2' />
          </IconButton>
        </div>
      </div>
      <hr className='my-4' />
      <WarehouseStats
        errored={connection.status === 'errored'}
        lastEventReceivedAt={connection.last_event_received_at}
        loading={isLoadingStats}
        totalEventsReceived={connection.total_events_received}
        uniqueEventsCount={connection.unique_events_count}
      />
      <hr className='my-4' />
      {connection.status === 'pending_connection' && (
        <div className='d-flex flex-row flex-nowrap align-items-center gap-2 text-muted mb-2'>
          <Icon name='info' width={14} fill='#656D7B' />
          <span>
            Your test event is on its way. It can take up to a few hours to
            process the first event.
          </span>
        </div>
      )}
      <WarehouseEventCodeHelp
        isFlagsmithDatabase={isFlagsmithDatabaseConnection(connection)}
      />
      {connection.warehouse_type === 'clickhouse' && (
        <div className='mt-3'>
          <WarehouseSetupSqlHelp
            label={CLICKHOUSE_SETUP_SQL_LABEL}
            sql={getClickHouseSetupSql(
              (connection.config &&
                'database' in connection.config &&
                connection.config.database) ||
                CLICKHOUSE_DEFAULTS.database,
            )}
          />
        </div>
      )}
      {connection.warehouse_type === 'databricks' &&
        'catalog' in connection.config && (
          <div className='mt-3'>
            <WarehouseSetupSqlHelp
              label={DATABRICKS_SETUP_SQL_LABEL}
              sql={getDatabricksSetupSql({
                catalog: connection.config.catalog,
                schema: connection.config.schema,
              })}
            />
          </div>
        )}
      {connection.warehouse_type === 'postgres' &&
        !isFlagsmithDatabaseConnection(connection) && (
          <div className='mt-3'>
            <WarehouseSetupSqlHelp
              label={POSTGRES_SETUP_SQL_LABEL}
              sql={getPostgresSetupSql(
                (connection.config as PostgresConfig).schema,
              )}
            />
          </div>
        )}
      {connection.warehouse_type === 'snowflake' &&
        'account_identifier' in connection.config && (
          <div className='mt-3'>
            <WarehouseSetupSqlHelp
              label={SNOWFLAKE_SETUP_SQL_LABEL}
              sql={getSnowflakeSetupSql({
                database: connection.config.database,
                role: connection.config.role,
                schema: connection.config.schema,
                user: connection.config.user,
                warehouse: connection.config.warehouse,
              })}
            />
          </div>
        )}
      <div className='d-flex justify-content-end mt-3'>
        {onTestConnection && !isConnected && (
          <Button
            id='warehouse-connection-test'
            theme='outline'
            size='small'
            onClick={onTestConnection}
            disabled={isSendingTestEvent}
          >
            {isSendingTestEvent ? 'Testing...' : 'Test connection'}
          </Button>
        )}
        {showSendFirstEvent && (
          <Button
            id='warehouse-send-first-event'
            theme='primary'
            size='small'
            onClick={onSendTestEvent}
            disabled={isSendingTestEvent}
          >
            {isSendingTestEvent ? 'Sending...' : 'Send your first event'}
          </Button>
        )}
      </div>
    </div>
  )
}

WarehouseConnectionCard.displayName = 'WarehouseConnectionCard'
export default WarehouseConnectionCard
