import { FC } from 'react'
import StatusBadge from 'components/base/StatusBadge'
import { RolloutStatus } from './types'
import { STATUS_LABELS, STATUS_TONES } from './utils'

// A rollout's state. StatusBadge, not Chip, so it never reads as a tag.
const StatusChip: FC<{ status: RolloutStatus }> = ({ status }) => (
  <StatusBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StatusBadge>
)

export default StatusChip
