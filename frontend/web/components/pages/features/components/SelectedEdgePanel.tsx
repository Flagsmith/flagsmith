import { FC } from 'react'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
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
  onChangePrerequisite?: (client: {
    clientX: number
    clientY: number
  }) => void
}

const draftNote: Record<EdgeChangeStatus, string | null> = {
  added: 'This relationship is a draft until you review changes.',
  live: null,
  removed: 'Marked for removal — still live until you review changes.',
}

const SelectedEdgePanel: FC<SelectedEdgePanelProps> = ({
  edge,
  isEditing,
  nameOf,
  onChangePrerequisite,
  onRemove,
  onRestore,
  onClear: _onClear,
  onSelectFeature,
  states,
  status,
}) => {
  const { featureId, prerequisiteId } = parseEdgeKey(edge)
  const dependentName = nameOf(featureId)
  const prerequisiteName = nameOf(prerequisiteId)
  const prerequisite = states.get(prerequisiteId)
  const satisfied = prerequisite?.configured_enabled === true
  const draftMessage = draftNote[status]

  return (
    <div className='dependency-explorer-relationship-details' aria-live='polite'>
      <div className='dependency-explorer-relationship-flow'>
        <button
          type='button'
          className='dependency-explorer-relationship-node'
          onClick={() => onSelectFeature(featureId)}
        >
          <span className='dependency-explorer-relationship-node-name'>
            {dependentName}
          </span>
          <span className='dependency-explorer-relationship-node-role'>
            Dependent feature
          </span>
        </button>
        <div className='dependency-explorer-relationship-link' aria-hidden>
          <span className='dependency-explorer-relationship-link-line' />
          <Icon
            name='chevron-down'
            width={18}
            height={18}
            className='dependency-explorer-relationship-link-icon'
            fill='currentColor'
          />
          <span className='dependency-explorer-relationship-link-label'>
            Requires
          </span>
        </div>
        <button
          type='button'
          className='dependency-explorer-relationship-node'
          onClick={() => onSelectFeature(prerequisiteId)}
        >
          <span className='dependency-explorer-relationship-node-name'>
            {prerequisiteName}
          </span>
          <span className='dependency-explorer-relationship-node-role'>
            Prerequisite feature
          </span>
        </button>
      </div>

      <div className='dependency-explorer-relationship-status-row'>
        <span>Relationship status</span>
        <span
          className={
            satisfied
              ? 'dependency-explorer-relationship-status-ok'
              : 'dependency-explorer-relationship-status-warn'
          }
        >
          {satisfied ? 'Satisfied' : 'Not satisfied'}
        </span>
      </div>

      {draftMessage && (
        <p className='dependency-explorer-relationship-draft small text-muted mb-0'>
          {draftMessage}
        </p>
      )}

      <p className='dependency-explorer-relationship-copy'>
        {dependentName} requires {prerequisiteName} to be enabled. If this
        prerequisite becomes unsatisfied, {dependentName} will serve as disabled.
      </p>

      {isEditing && status !== 'removed' && (
        <div className='dependency-explorer-relationship-actions'>
          <div className='dependency-explorer-relationship-actions-title'>
            Actions available in Edit mode
          </div>
          {onChangePrerequisite && (
            <Button
              theme='text'
              className='dependency-explorer-relationship-action'
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                onChangePrerequisite({
                  clientX: rect.left,
                  clientY: rect.bottom + 6,
                })
              }}
            >
              Change prerequisite
            </Button>
          )}
          <Button
            theme='text'
            className='dependency-explorer-relationship-action dependency-explorer-relationship-action--danger'
            onClick={onRemove}
          >
            <Icon name='trash-2' width={16} height={16} fill='currentColor' />
            Remove relationship
          </Button>
        </div>
      )}

      {isEditing && status === 'removed' && (
        <div className='dependency-explorer-relationship-actions'>
          <Button
            theme='outline'
            className='w-100'
            onClick={onRestore}
          >
            Keep relationship
          </Button>
        </div>
      )}

      {!isEditing && (
        <p className='text-muted small mb-0'>
          Use Edit dependencies to change or remove this relationship.
        </p>
      )}
    </div>
  )
}

export default SelectedEdgePanel