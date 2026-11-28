import { FC, useState } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import { useGetFeatureDependencyImpactQuery } from 'common/services/useFeatureDependency'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import {
  configuredLabel,
  countNoun,
  statusBadgeClass,
  statusLabel,
} from './dependencyExplorerUtils'
import { LayoutEdge } from './environmentDependencyLayout'
import { EdgeChangeStatus, EdgeKey, edgeKey } from './dependencyDraft'
import AddPrerequisiteControl from './AddPrerequisiteControl'
import { DependencyDraft } from './useDependencyDraft'

type SelectedFeaturePanelProps = {
  environmentId: string
  feature: FeatureEnvironmentDependencyState
  edges: LayoutEdge[]
  states: Map<number, FeatureEnvironmentDependencyState>
  draft: DependencyDraft
  onClear: () => void
  onOpenFeature: (featureId: number) => void
  onSelectFeature: (featureId: number) => void
}

const changeBadge = (status: EdgeChangeStatus) =>
  status === 'live' ? null : (
    <span className='badge badge-light text-dark ms-1'>
      {status === 'added' ? 'Adding' : 'Removing'}
    </span>
  )

const SelectedFeaturePanel: FC<SelectedFeaturePanelProps> = ({
  draft,
  edges,
  environmentId,
  feature,
  onClear,
  onOpenFeature,
  onSelectFeature,
  states,
}) => {
  const [exploreImpact, setExploreImpact] = useState(false)
  const { data: impact } = useGetFeatureDependencyImpactQuery(
    { environmentId, featureId: feature.id },
    { skip: !exploreImpact },
  )
  const { isEditing } = draft
  const statusOf = (key: EdgeKey) => draft.edgeStatus(key)
  const prerequisites = edges.filter((edge) => edge.feature.id === feature.id)
  const dependents = edges.filter((edge) => edge.prerequisite.id === feature.id)
  const unsatisfied = prerequisites.filter(
    (edge) =>
      statusOf(edgeKey(feature.id, edge.prerequisite.id)) !== 'removed' &&
      states.get(edge.prerequisite.id)?.configured_enabled !== true,
  )

  return (
    <div className='border rounded p-3 mt-3'>
      <div className='d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2'>
        <div>
          <h5 className='mb-1'>{feature.name}</h5>
          <span className={`badge ${statusBadgeClass(feature.effective_status)}`}>
            {statusLabel(feature.effective_status)}
          </span>
          <p className='text-muted small mb-0 mt-2'>
            Configured: {configuredLabel(feature.configured_enabled)}
            {' · '}
            {countNoun(feature.prerequisite_count, 'prerequisite', 'prerequisites')}
            {' · '}
            {countNoun(
              feature.dependent_count,
              'direct dependent',
              'direct dependents',
            )}
          </p>
        </div>
        <div className='d-flex gap-2'>
          <Button theme='outline' size='small' onClick={onClear}>
            Clear selection
          </Button>
          <Button
            theme='primary'
            size='small'
            onClick={() => onOpenFeature(feature.id)}
          >
            Open feature
          </Button>
        </div>
      </div>

      {feature.effective_status === 'blocked' && !!unsatisfied.length && (
        <p className='small mb-2'>
          <strong>Why blocked:</strong> {feature.name} is on, but cannot serve
          as enabled because{' '}
          {unsatisfied.map((edge) => edge.prerequisite.name).join(', ')}{' '}
          {unsatisfied.length === 1 ? 'is' : 'are'} not on in this environment.
        </p>
      )}

      {!!prerequisites.length && (
        <div className='mb-2'>
          <h6 className='mb-1'>Requires</h6>
          <ul className='list-unstyled mb-0'>
            {prerequisites.map((edge) => {
              const key = edgeKey(feature.id, edge.prerequisite.id)
              const satisfied =
                states.get(edge.prerequisite.id)?.configured_enabled === true
              return (
                <li key={key} className='d-flex align-items-center gap-1'>
                  <Button
                    theme='text'
                    size='small'
                    onClick={() => onSelectFeature(edge.prerequisite.id)}
                  >
                    {edge.prerequisite.name}
                  </Button>
                  <span className='small text-muted'>
                    – {satisfied ? 'satisfied' : 'not satisfied'}
                  </span>
                  {changeBadge(statusOf(key))}
                  {isEditing && statusOf(key) !== 'removed' && (
                    <Button
                      theme='text'
                      size='xSmall'
                      onClick={() => draft.removeEdge(key)}
                      aria-label={`Remove ${edge.prerequisite.name} as a prerequisite`}
                    >
                      Remove
                    </Button>
                  )}
                  {isEditing && statusOf(key) === 'removed' && (
                    <Button
                      theme='text'
                      size='xSmall'
                      onClick={() => draft.restoreEdge(key)}
                    >
                      Undo
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {!!dependents.length && (
        <div className='mb-2'>
          <h6 className='mb-1'>Required by</h6>
          <ul className='list-unstyled mb-0'>
            {dependents.map((edge) => (
              <li key={edge.feature.id} className='d-flex align-items-center gap-1'>
                <Button
                  theme='text'
                  size='small'
                  onClick={() => onSelectFeature(edge.feature.id)}
                >
                  {edge.feature.name}
                </Button>
                {changeBadge(statusOf(edgeKey(edge.feature.id, feature.id)))}
              </li>
            ))}
          </ul>
        </div>
      )}

      {isEditing && (
        <AddPrerequisiteControl
          featureId={feature.id}
          featureName={feature.name}
          features={[...states.values()]}
          canConnect={draft.canConnect}
          onAdd={(prerequisiteId) => draft.addEdge(feature.id, prerequisiteId)}
        />
      )}

      {!isEditing && feature.dependent_count > 0 && (
        <>
          <Button
            theme={exploreImpact ? 'primary' : 'outline'}
            size='small'
            className='mt-2'
            onClick={() => setExploreImpact((value) => !value)}
          >
            {exploreImpact
              ? 'Showing structural impact'
              : 'Explore impact of disabling'}
          </Button>
          {exploreImpact && impact && (
            <>
              <Banner type='warning' className='my-2'>
                Structural reachability only – no live values change.
              </Banner>
              {impact.direct_dependents.map((edge) => (
                <div
                  key={edge.feature.id}
                  className='d-flex justify-content-between py-1 border-bottom'
                >
                  <Button
                    theme='text'
                    size='small'
                    onClick={() => onSelectFeature(edge.feature.id)}
                  >
                    {edge.feature.name}
                  </Button>
                  <span className='text-muted small'>
                    Currently{' '}
                    {statusLabel(
                      states.get(edge.feature.id)?.effective_status ??
                        'unknown',
                    ).toLowerCase()}
                  </span>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  )
}

export default SelectedFeaturePanel
