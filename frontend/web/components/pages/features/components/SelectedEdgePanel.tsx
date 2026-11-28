import { FC, useState } from 'react'
import Button from 'components/base/forms/Button'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { configuredLabel, statusLabel } from './dependencyExplorerUtils'
import {
  ConnectCheck,
  EdgeChangeStatus,
  EdgeKey,
  parseEdgeKey,
} from './dependencyDraft'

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
  canReconnect: (prerequisiteId: number) => ConnectCheck
  onReconnect: (prerequisiteId: number) => void
}

const statusCopy: Record<EdgeChangeStatus, string> = {
  added: 'Pending addition – not live yet',
  live: 'Live',
  removed: 'Pending removal – still live',
}

const SelectedEdgePanel: FC<SelectedEdgePanelProps> = ({
  canReconnect,
  edge,
  isEditing,
  nameOf,
  onClear,
  onReconnect,
  onRemove,
  onRestore,
  onSelectFeature,
  states,
  status,
}) => {
  const [newPrerequisiteId, setNewPrerequisiteId] = useState('')
  const { featureId, prerequisiteId } = parseEdgeKey(edge)
  const candidates = [...states.values()]
    .filter((f) => f.id !== featureId && f.id !== prerequisiteId)
    .map((feature) => ({ check: canReconnect(feature.id), feature }))
    .sort((a, b) => a.feature.name.localeCompare(b.feature.name))
  const chosen = candidates.find(
    (candidate) => String(candidate.feature.id) === newPrerequisiteId,
  )
  const prerequisite = states.get(prerequisiteId)
  const satisfied = prerequisite?.configured_enabled === true
  return (
    <div className='border rounded p-3 mt-3' aria-live='polite'>
      <div className='d-flex flex-wrap justify-content-between align-items-start gap-2'>
        <div>
          <h5 className='mb-1'>Relationship</h5>
          <p className='mb-2'>
            <Button theme='text' onClick={() => onSelectFeature(featureId)}>
              {nameOf(featureId)}
            </Button>{' '}
            requires{' '}
            <Button
              theme='text'
              onClick={() => onSelectFeature(prerequisiteId)}
            >
              {nameOf(prerequisiteId)}
            </Button>
          </p>
          <p className='text-muted small mb-0'>
            Status: {statusCopy[status]}
            {' · '}
            Prerequisite is {configuredLabel(prerequisite?.configured_enabled)}
            {' – '}
            {satisfied ? 'satisfied' : 'not satisfied'}
            {' · '}
            Dependent is{' '}
            {statusLabel(states.get(featureId)?.effective_status ?? 'unknown')}
          </p>
        </div>
        <div className='d-flex gap-2'>
          <Button theme='outline' size='small' onClick={onClear}>
            Clear selection
          </Button>
          {isEditing &&
            (status === 'removed' ? (
              <Button theme='outline' size='small' onClick={onRestore}>
                Keep relationship
              </Button>
            ) : (
              <Button theme='danger' size='small' onClick={onRemove}>
                Remove relationship
              </Button>
            ))}
        </div>
      </div>
      {isEditing && status !== 'removed' && (
        <>
          <div className='d-flex flex-wrap align-items-center gap-2 mt-3'>
            <label
              htmlFor={`reconnect-${edge}`}
              className='small fw-semibold mb-0'
            >
              Change the prerequisite to
            </label>
            <select
              id={`reconnect-${edge}`}
              className='form-select'
              style={{ maxWidth: 280 }}
              value={newPrerequisiteId}
              onChange={(e) => setNewPrerequisiteId(e.target.value)}
            >
              <option value=''>Choose a feature…</option>
              {candidates.map(({ check, feature }) => (
                <option
                  key={feature.id}
                  value={feature.id}
                  disabled={!check.ok}
                  title={check.ok ? undefined : check.message}
                >
                  {feature.name}
                  {check.ok ? '' : ' – not allowed'}
                </option>
              ))}
            </select>
            <Button
              theme='outline'
              size='small'
              disabled={!chosen?.check.ok}
              onClick={() => {
                if (!chosen) return
                onReconnect(chosen.feature.id)
                setNewPrerequisiteId('')
              }}
            >
              Change
            </Button>
          </div>
          <p className='text-muted small mb-0 mt-2'>
            Changing or removing a relationship never deletes either feature.
            A change is applied as a removal then an addition, together.
          </p>
        </>
      )}
    </div>
  )
}

export default SelectedEdgePanel
