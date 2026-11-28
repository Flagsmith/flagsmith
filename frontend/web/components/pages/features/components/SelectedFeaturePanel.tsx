import { CSSProperties, FC, useState } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import { useGetFeatureDependencyImpactQuery } from 'common/services/useFeatureDependency'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import {
  configuredLabel,
  countNoun,
  statusLabel,
} from './dependencyExplorerUtils'
import { LayoutEdge } from './environmentDependencyLayout'
import { EdgeChangeStatus, EdgeKey, edgeKey } from './dependencyDraft'
import AddPrerequisiteControl from './AddPrerequisiteControl'
import { DependencyDraft } from './useDependencyDraft'
import { statusColour } from './graphTheme'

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

const effectiveStateLabel = (
  feature: FeatureEnvironmentDependencyState,
): string => {
  switch (feature.effective_status) {
    case 'enabled':
      return 'ON'
    case 'disabled':
      return 'OFF'
    case 'blocked':
      return configuredLabel(feature.configured_enabled)
    default:
      return 'Unknown'
  }
}

const prerequisiteSummary = (
  satisfied: number,
  total: number,
  feature: FeatureEnvironmentDependencyState,
) => {
  if (!total) {
    return 'This feature has no prerequisites on the graph.'
  }
  if (satisfied === total && feature.effective_status === 'enabled') {
    return 'All prerequisites are satisfied. This feature can serve as enabled.'
  }
  if (satisfied < total) {
    return `${total - satisfied} prerequisite${
      total - satisfied === 1 ? '' : 's'
    } not satisfied. This feature cannot serve as enabled.`
  }
  return `${statusLabel(feature.effective_status)} in this environment.`
}

const SelectedFeaturePanel: FC<SelectedFeaturePanelProps> = ({
  draft,
  edges,
  environmentId,
  feature,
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
  const activePrerequisites = prerequisites.filter(
    (edge) => statusOf(edgeKey(feature.id, edge.prerequisite.id)) !== 'removed',
  )
  const satisfiedCount = activePrerequisites.filter(
    (edge) => states.get(edge.prerequisite.id)?.configured_enabled === true,
  ).length
  const totalPrereqs = activePrerequisites.length
  const progress =
    totalPrereqs > 0 ? Math.round((satisfiedCount / totalPrereqs) * 100) : 0

  return (
    <div className='dependency-explorer-feature-details' aria-live='polite'>
      <div className='dependency-explorer-feature-details-identity'>
        <h4 className='dependency-explorer-feature-details-name mb-2'>
          {feature.name}
        </h4>
        <div className='dependency-explorer-feature-details-status'>
          <span
            className='rounded-circle d-inline-block flex-shrink-0'
            style={{
              backgroundColor: statusColour[feature.effective_status],
              height: 8,
              width: 8,
            }}
            aria-hidden
          />
          <span>{statusLabel(feature.effective_status)}</span>
        </div>
      </div>

      <dl className='dependency-explorer-feature-details-states'>
        <div>
          <dt>Configured state</dt>
          <dd>{configuredLabel(feature.configured_enabled)}</dd>
        </div>
        <div>
          <dt>Effective state</dt>
          <dd>{effectiveStateLabel(feature)}</dd>
        </div>
      </dl>

      {!!totalPrereqs && (
        <section className='dependency-explorer-feature-details-section'>
          <h6 className='dependency-explorer-feature-details-heading'>
            Prerequisites ({satisfiedCount}/{totalPrereqs} satisfied)
          </h6>
          <div
            className='dependency-explorer-feature-details-progress'
            role='progressbar'
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label='Prerequisites satisfied'
            style={
              {
                '--dependency-prereq-progress': `${progress}%`,
              } as React.CSSProperties
            }
          />
          <ul className='list-unstyled mb-0 dependency-explorer-feature-details-prereqs'>
            {prerequisites.map((edge) => {
              const key = edgeKey(feature.id, edge.prerequisite.id)
              const change = statusOf(key)
              if (change === 'removed') return null
              const prerequisite = states.get(edge.prerequisite.id)
              const satisfied = prerequisite?.configured_enabled === true
              return (
                <li key={key}>
                  <button
                    type='button'
                    className='dependency-explorer-feature-details-prereq'
                    onClick={() => onSelectFeature(edge.prerequisite.id)}
                  >
                    <span
                      className={`dependency-explorer-feature-details-prereq-icon ${
                        satisfied
                          ? 'dependency-explorer-feature-details-prereq-icon--ok'
                          : 'dependency-explorer-feature-details-prereq-icon--warn'
                      }`}
                      aria-hidden
                    >
                      <Icon
                        name={satisfied ? 'checkmark' : 'close'}
                        width={12}
                        height={12}
                        fill='currentColor'
                      />
                    </span>
                    <span className='dependency-explorer-feature-details-prereq-text'>
                      <span className='dependency-explorer-feature-details-prereq-name'>
                        {edge.prerequisite.name}
                        {changeBadge(change)}
                      </span>
                      <span className='dependency-explorer-feature-details-prereq-meta'>
                        {statusLabel(
                          prerequisite?.effective_status ?? 'unknown',
                        )}{' '}
                        · {satisfied ? 'Satisfied' : 'Not satisfied'}
                      </span>
                    </span>
                    <Icon
                      name='chevron-right'
                      width={16}
                      height={16}
                      className='dependency-explorer-feature-details-prereq-chevron'
                      fill='currentColor'
                    />
                  </button>
                  {isEditing && change !== 'removed' && (
                    <Button
                      theme='text'
                      size='xSmall'
                      className='dependency-explorer-feature-details-prereq-edit'
                      onClick={() => draft.removeEdge(key)}
                    >
                      Remove from draft
                    </Button>
                  )}
                  {isEditing && change === 'removed' && (
                    <Button
                      theme='text'
                      size='xSmall'
                      className='dependency-explorer-feature-details-prereq-edit'
                      onClick={() => draft.restoreEdge(key)}
                    >
                      Undo removal
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
          <p className='dependency-explorer-feature-details-summary'>
            {prerequisiteSummary(satisfiedCount, totalPrereqs, feature)}
          </p>
        </section>
      )}

      {!!dependents.length && (
        <section className='dependency-explorer-feature-details-section'>
          <h6 className='dependency-explorer-feature-details-heading'>
            Required by ({dependents.length})
          </h6>
          <ul className='list-unstyled mb-0 dependency-explorer-feature-details-prereqs'>
            {dependents.map((edge) => (
              <li key={edge.feature.id}>
                <button
                  type='button'
                  className='dependency-explorer-feature-details-prereq'
                  onClick={() => onSelectFeature(edge.feature.id)}
                >
                  <span className='dependency-explorer-feature-details-prereq-text'>
                    <span className='dependency-explorer-feature-details-prereq-name'>
                      {edge.feature.name}
                      {changeBadge(
                        statusOf(edgeKey(edge.feature.id, feature.id)),
                      )}
                    </span>
                    <span className='dependency-explorer-feature-details-prereq-meta'>
                      {statusLabel(
                        states.get(edge.feature.id)?.effective_status ??
                          'unknown',
                      )}
                    </span>
                  </span>
                  <Icon
                    name='chevron-right'
                    width={16}
                    height={16}
                    className='dependency-explorer-feature-details-prereq-chevron'
                    fill='currentColor'
                  />
                </button>
              </li>
            ))}
          </ul>
        </section>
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
            className='mt-2 w-100'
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

      <Button
        theme='outline'
        className='dependency-explorer-feature-details-open'
        onClick={() => onOpenFeature(feature.id)}
      >
        Open feature
      </Button>
    </div>
  )
}

export default SelectedFeaturePanel