import { CSSProperties, FC, useState } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import { useGetFeatureDependencyImpactQuery } from 'common/services/useFeatureDependency'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import {
  configuredLabel,
  isPrerequisiteFeaturePanel,
  statusLabel,
} from './dependencyExplorerUtils'
import { LayoutEdge } from './environmentDependencyLayout'
import { EdgeChangeStatus, EdgeKey, edgeKey } from './dependencyDraft'
import AddPrerequisiteControl from './AddPrerequisiteControl'
import { DependencyDraft } from './useDependencyDraft'
import { statusColour } from './graphTheme'
import { FocusRelationshipsIcon } from './ExplorerIcons'

type SelectedFeaturePanelProps = {
  environmentId: string
  feature: FeatureEnvironmentDependencyState
  edges: LayoutEdge[]
  states: Map<number, FeatureEnvironmentDependencyState>
  draft: DependencyDraft
  onClear: () => void
  onOpenFeature: (featureId: number) => void
  onSelectFeature: (featureId: number) => void
  onEnterRelationshipFocus?: () => void
  relationshipFocusActive?: boolean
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

const dependentMeta = (feature: FeatureEnvironmentDependencyState | undefined) => {
  if (!feature) return 'Unknown'
  if (feature.effective_status === 'enabled') {
    return 'Currently enabled'
  }
  return `Currently ${statusLabel(feature.effective_status).toLowerCase()}`
}

const PrerequisiteFeatureDetails: FC<{
  environmentId: string
  feature: FeatureEnvironmentDependencyState
  activeDependents: LayoutEdge[]
  totalPrereqs: number
  isEditing: boolean
  statusOf: (key: EdgeKey) => EdgeChangeStatus
  states: Map<number, FeatureEnvironmentDependencyState>
  onOpenFeature: (featureId: number) => void
  onSelectFeature: (featureId: number) => void
  onEnterRelationshipFocus?: () => void
  relationshipFocusActive?: boolean
}> = ({
  activeDependents,
  environmentId,
  feature,
  isEditing,
  onEnterRelationshipFocus,
  onOpenFeature,
  onSelectFeature,
  relationshipFocusActive = false,
  states,
  statusOf,
  totalPrereqs,
}) => {
  const [simulate, setSimulate] = useState(false)
  const { data: impact } = useGetFeatureDependencyImpactQuery(
    { environmentId, featureId: feature.id },
    { skip: !simulate },
  )
  const enabledDependents = activeDependents.filter(
    (edge) => states.get(edge.feature.id)?.effective_status === 'enabled',
  ).length

  return (
    <div className='dependency-explorer-feature-details' aria-live='polite'>
      <p className='dependency-explorer-feature-details-eyebrow mb-2'>
        Prerequisite feature
      </p>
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

      <dl className='dependency-explorer-feature-details-metrics'>
        <div>
          <dt>Direct dependents</dt>
          <dd>{activeDependents.length}</dd>
        </div>
        <div>
          <dt>Prerequisites</dt>
          <dd>{totalPrereqs}</dd>
        </div>
      </dl>

      <section className='dependency-explorer-feature-details-section'>
        <h6 className='dependency-explorer-feature-details-heading'>Required by</h6>
        <ul className='list-unstyled mb-0 dependency-explorer-feature-details-dependents'>
          {activeDependents.map((edge) => {
            const dependent = states.get(edge.feature.id)
            const change = statusOf(edgeKey(edge.feature.id, feature.id))
            return (
              <li key={edge.feature.id}>
                <button
                  type='button'
                  className='dependency-explorer-feature-details-dependent'
                  onClick={() => onSelectFeature(edge.feature.id)}
                >
                  <span
                    className='rounded-circle d-inline-block flex-shrink-0'
                    style={{
                      backgroundColor:
                        dependent?.effective_status === 'unknown'
                          ? 'transparent'
                          : statusColour[
                              dependent?.effective_status ?? 'unknown'
                            ],
                      border: `1px solid ${
                        statusColour[dependent?.effective_status ?? 'unknown']
                      }`,
                      height: 8,
                      width: 8,
                    }}
                    aria-hidden
                  />
                  <span className='dependency-explorer-feature-details-dependent-text'>
                    <span className='dependency-explorer-feature-details-dependent-name'>
                      {edge.feature.name}
                      {changeBadge(change)}
                    </span>
                    <span className='dependency-explorer-feature-details-dependent-meta'>
                      {dependentMeta(dependent)}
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
            )
          })}
        </ul>
      </section>

      {!isEditing && enabledDependents > 0 && (
        <div className='dependency-explorer-feature-details-impact'>
          <Icon name='warning' width={18} height={18} fill='var(--color-icon-warning)' />
          <div>
            <div className='dependency-explorer-feature-details-impact-title'>
              Potential impact
            </div>
            <p className='dependency-explorer-feature-details-impact-copy mb-0'>
              Disabling this flag would block {enabledDependents} currently enabled{' '}
              {enabledDependents === 1 ? 'feature' : 'features'} at the environment
              level.
            </p>
          </div>
        </div>
      )}

      {!isEditing && (
        <>
          <Button
            theme={simulate ? 'primary' : 'primary'}
            className='dependency-explorer-feature-details-simulate'
            onClick={() => setSimulate((value) => !value)}
          >
            {simulate ? 'Hide simulation' : 'Simulate disabling'}
          </Button>
          {simulate && impact && (
            <>
              <Banner type='warning' className='my-0'>
                Structural reachability only – no live values change.
              </Banner>
              <ul className='list-unstyled mb-0 dependency-explorer-feature-details-dependents'>
                {impact.direct_dependents.map((edge) => (
                  <li key={edge.feature.id}>
                    <button
                      type='button'
                      className='dependency-explorer-feature-details-dependent'
                      onClick={() => onSelectFeature(edge.feature.id)}
                    >
                      <span className='dependency-explorer-feature-details-dependent-text'>
                        <span className='dependency-explorer-feature-details-dependent-name'>
                          {edge.feature.name}
                        </span>
                        <span className='dependency-explorer-feature-details-dependent-meta'>
                          Would become{' '}
                          {statusLabel(
                            states.get(edge.feature.id)?.effective_status ??
                              'unknown',
                          ).toLowerCase()}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <div className='dependency-explorer-feature-details-actions'>
        {(activeDependents.length > 0 || totalPrereqs > 0) &&
          onEnterRelationshipFocus && (
            <Button
              theme='primary'
              className='w-100 d-flex align-items-center justify-content-center gap-2'
              onClick={onEnterRelationshipFocus}
              disabled={relationshipFocusActive}
            >
              <FocusRelationshipsIcon width={16} height={16} />
              Focus relationships
            </Button>
          )}
        <Button
          theme='outline'
          className='dependency-explorer-feature-details-open'
          onClick={() => onOpenFeature(feature.id)}
        >
          Open feature
        </Button>
      </div>
    </div>
  )
}

const SelectedFeaturePanel: FC<SelectedFeaturePanelProps> = ({
  draft,
  edges,
  environmentId,
  feature,
  onEnterRelationshipFocus,
  onOpenFeature,
  onSelectFeature,
  relationshipFocusActive = false,
  states,
}) => {
  const { isEditing } = draft
  const statusOf = (key: EdgeKey) => draft.edgeStatus(key)
  const prerequisites = edges.filter((edge) => edge.feature.id === feature.id)
  const dependents = edges.filter((edge) => edge.prerequisite.id === feature.id)
  const activePrerequisites = prerequisites.filter(
    (edge) => statusOf(edgeKey(feature.id, edge.prerequisite.id)) !== 'removed',
  )
  const activeDependents = dependents.filter(
    (edge) => statusOf(edgeKey(edge.feature.id, feature.id)) !== 'removed',
  )
  const satisfiedCount = activePrerequisites.filter(
    (edge) => states.get(edge.prerequisite.id)?.configured_enabled === true,
  ).length
  const totalPrereqs = activePrerequisites.length
  const progress =
    totalPrereqs > 0 ? Math.round((satisfiedCount / totalPrereqs) * 100) : 0
  const prerequisitePanel = isPrerequisiteFeaturePanel(
    feature.id,
    edges,
    statusOf,
  )

  const relationshipCount = activePrerequisites.length + activeDependents.length

  if (prerequisitePanel) {
    return (
      <PrerequisiteFeatureDetails
        environmentId={environmentId}
        feature={feature}
        activeDependents={activeDependents}
        totalPrereqs={totalPrereqs}
        isEditing={isEditing}
        statusOf={statusOf}
        states={states}
        onEnterRelationshipFocus={onEnterRelationshipFocus}
        onOpenFeature={onOpenFeature}
        onSelectFeature={onSelectFeature}
        relationshipFocusActive={relationshipFocusActive}
      />
    )
  }

  return (
    <div className='dependency-explorer-feature-details' aria-live='polite'>
      <p className='dependency-explorer-feature-details-eyebrow mb-2'>
        Dependent feature
      </p>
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
              } as CSSProperties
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

      {isEditing && (
        <AddPrerequisiteControl
          featureId={feature.id}
          featureName={feature.name}
          features={[...states.values()]}
          canConnect={draft.canConnect}
          onAdd={(prerequisiteId) => draft.addEdge(feature.id, prerequisiteId)}
        />
      )}

      <div className='dependency-explorer-feature-details-actions'>
        {relationshipCount > 0 && onEnterRelationshipFocus && (
          <Button
            theme='primary'
            className='w-100 d-flex align-items-center justify-content-center gap-2'
            onClick={onEnterRelationshipFocus}
            disabled={relationshipFocusActive}
          >
            <FocusRelationshipsIcon width={16} height={16} />
            Focus relationships
          </Button>
        )}
        <Button
          theme='outline'
          className='dependency-explorer-feature-details-open'
          onClick={() => onOpenFeature(feature.id)}
        >
          Open feature
        </Button>
      </div>
    </div>
  )
}

export default SelectedFeaturePanel