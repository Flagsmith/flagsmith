import { FC } from 'react'
import Button from 'components/base/forms/Button'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { configuredLabel, statusLabel } from './dependencyExplorerUtils'
import { EdgeChangeStatus, EdgeKey, parseEdgeKey } from './dependencyDraft'

type SelectedEdgePanelProps = {
  edge: EdgeKey
  status: EdgeChangeStatus
  states: Map<number, FeatureEnvironmentDependencyState>
  nameOf: (featureId: number) => string
  isEditing: boolean
  onRemove: () => void
  onRestore: () => void
  onClear: () => void
  onSelectFeature: (featureId: number) => void
}

const statusCopy: Record<EdgeChangeStatus, string> = {
  added: 'Draft – review to save',
  live: 'Live',
  removed: 'Marked for removal – still live until you review',
}

const SelectedEdgePanel: FC<SelectedEdgePanelProps> = ({
  edge,
  isEditing,
  nameOf,
  onClear,
  onRemove,
  onRestore,
  onSelectFeature,
  states,
  status,
}) => {
  const { featureId, prerequisiteId } = parseEdgeKey(edge)
  const prerequisite = states.get(prerequisiteId)
  const satisfied = prerequisite?.configured_enabled === true
  return (
    <div className='dependency-explorer-details-card' aria-live='polite'>
      <h5 className='mb-1'>Relationship</h5>
      <p className='mb-2'>
        <Button theme='text' onClick={() => onSelectFeature(featureId)}>
          {nameOf(featureId)}
        </Button>{' '}
        requires{' '}
        <Button theme='text' onClick={() => onSelectFeature(prerequisiteId)}>
          {nameOf(prerequisiteId)}
        </Button>
      </p>
      <p className='text-muted small mb-3'>
        {statusCopy[status]}
        {' · '}
        Prerequisite is {configuredLabel(prerequisite?.configured_enabled)}
        {' – '}
        {satisfied ? 'satisfied' : 'not satisfied'}
        {' · '}
        Dependent is{' '}
        {statusLabel(states.get(featureId)?.effective_status ?? 'unknown')}
      </p>
      <div className='dependency-explorer-details-actions'>
        {isEditing &&
          (status === 'removed' ? (
            <Button theme='outline' size='small' onClick={onRestore}>
              Keep relationship
            </Button>
          ) : (
            <Button theme='danger' size='small' onClick={onRemove}>
              Remove from draft
            </Button>
          ))}
        <Button theme='outline' size='small' onClick={onClear}>
          Done
        </Button>
      </div>
      {isEditing && status === 'added' && (
        <p className='text-muted small mb-0 mt-3'>
          Use Review changes when you are ready to save. Drag the handle on the
          graph to point this at a different prerequisite.
        </p>
      )}
    </div>
  )
}

export default SelectedEdgePanel
