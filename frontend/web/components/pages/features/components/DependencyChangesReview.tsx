import { FC } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import { statusLabel } from './dependencyExplorerUtils'
import { DraftEdge, StateTransition, edgeKey } from './dependencyDraft'
import { DependencyDraft } from './useDependencyDraft'

type DependencyChangesReviewProps = {
  draft: DependencyDraft
  environmentName: string
  onBack: () => void
  onApply: () => void
}

const EdgeList: FC<{
  title: string
  edges: DraftEdge[]
  nameOf: (featureId: number) => string
  failedKey?: string
}> = ({ edges, failedKey, nameOf, title }) =>
  edges.length ? (
    <div className='mb-3'>
      <h6 className='mb-1'>
        {title} ({edges.length})
      </h6>
      <ul className='mb-0 ps-3'>
        {edges.map((edge) => {
          const key = edgeKey(edge.featureId, edge.prerequisiteId)
          return (
            <li
              key={key}
              className={key === failedKey ? 'text-danger fw-semibold' : ''}
            >
              {nameOf(edge.featureId)} requires {nameOf(edge.prerequisiteId)}
              {key === failedKey ? ' – refused' : ''}
            </li>
          )
        })}
      </ul>
    </div>
  ) : null

const TransitionList: FC<{ transitions: StateTransition[] }> = ({
  transitions,
}) => (
  <ul className='mb-0 ps-3'>
    {transitions.map((transition) => (
      <li key={transition.id}>
        <strong>{transition.name}</strong>: {statusLabel(transition.before)} →{' '}
        {statusLabel(transition.after)}
      </li>
    ))}
  </ul>
)

// What the draft would change, compared with the live graph, before anything
// is written.
const DependencyChangesReview: FC<DependencyChangesReviewProps> = ({
  draft,
  environmentName,
  onApply,
  onBack,
}) => {
  const { changes, failure, impact, isApplying, nameOf } = draft
  const failedKey = failure?.kind === 'refused' ? failure.edge : undefined
  return (
    <div className='border rounded p-3' aria-live='polite'>
      <h5 className='mb-1'>Review dependency changes</h5>
      <p className='text-muted small mb-3'>
        Environment: <strong>{environmentName}</strong>. Nothing changes until
        you apply. All changes are applied together, or none are.
      </p>

      <EdgeList
        title='Relationships to add'
        edges={changes.additions}
        nameOf={nameOf}
        failedKey={failedKey}
      />
      <EdgeList
        title='Relationships to remove'
        edges={changes.removals}
        nameOf={nameOf}
        failedKey={failedKey}
      />

      <h6 className='mb-1'>Predicted environment-level states</h6>
      {impact.transitions.length ? (
        <>
          {!!impact.newlyUnblocked.length && (
            <Banner type='warning' className='mb-2'>
              {impact.newlyUnblocked.length === 1
                ? 'A feature will start serving as enabled.'
                : `${impact.newlyUnblocked.length} features will start serving as enabled.`}{' '}
              Removing a prerequisite can switch functionality on.
            </Banner>
          )}
          <TransitionList transitions={impact.transitions} />
        </>
      ) : (
        <p className='small mb-0'>No feature changes state.</p>
      )}
      <p className='text-muted small mt-2 mb-3'>
        {impact.unchanged} features keep their state
        {impact.stillBlocked ? `, ${impact.stillBlocked} of them blocked` : ''}.
        Predictions use environment-level configuration only; identity and
        segment overrides are not evaluated.
      </p>

      {failure?.kind === 'conflict' && (
        <Banner type='warning' className='mb-3'>
          Dependencies in this environment changed since you started editing.
          Reload to replay your changes on top of the latest configuration,
          then review again.
        </Banner>
      )}
      {failure?.kind === 'refused' && (
        <Banner type='error' className='mb-3' title='Nothing was changed'>
          {failure.message}
        </Banner>
      )}

      <div className='d-flex flex-wrap gap-2 justify-content-end'>
        <Button theme='outline' onClick={onBack} disabled={isApplying}>
          Back to editing
        </Button>
        {failure?.kind === 'conflict' ? (
          <Button theme='primary' onClick={draft.reload}>
            Reload and review
          </Button>
        ) : (
          <Button theme='primary' onClick={onApply} disabled={isApplying}>
            {isApplying ? 'Applying…' : 'Apply changes'}
          </Button>
        )}
      </div>
    </div>
  )
}

export default DependencyChangesReview
