import { FC } from 'react'
import BaseStatusBadge, { StatusBadgeTone } from 'components/base/StatusBadge'
import { ExperimentStatus } from 'common/types/responses'
import { EXPERIMENT_STATUS_LABELS } from 'components/experiments/constants'

const TONES: Record<ExperimentStatus, StatusBadgeTone> = {
  completed: 'neutral',
  created: 'info',
  paused: 'warning',
  running: 'success',
}

type StatusBadgeProps = {
  status: ExperimentStatus
}

const StatusBadge: FC<StatusBadgeProps> = ({ status }) => (
  <BaseStatusBadge tone={TONES[status]}>
    {EXPERIMENT_STATUS_LABELS[status]}
  </BaseStatusBadge>
)

export default StatusBadge
