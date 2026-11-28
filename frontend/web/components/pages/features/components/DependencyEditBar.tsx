import { FC } from 'react'
import Button from 'components/base/forms/Button'
import { countNoun } from './dependencyExplorerUtils'

type DependencyEditBarProps = {
  count: number
  isBusy: boolean
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onDiscard: () => void
  onReview: () => void
}

// Sticks to the bottom of the explorer while editing, so the way to review or
// discard the draft is always in reach.
const DependencyEditBar: FC<DependencyEditBarProps> = ({
  canRedo,
  canUndo,
  count,
  isBusy,
  onDiscard,
  onRedo,
  onReview,
  onUndo,
}) => (
  <div
    className='dependency-explorer-edit-bar d-flex flex-wrap align-items-center gap-2 border rounded p-2 mt-3'
    role='region'
    aria-label='Pending dependency changes'
  >
    <span className='small fw-semibold me-auto' aria-live='polite'>
      {count
        ? `${countNoun(count, 'pending change', 'pending changes')} – not saved yet`
        : 'No pending changes'}
      <span className='d-block fw-normal text-muted'>
        Discarding this draft does not undo feature flags you already created.
      </span>
    </span>
    <Button
      theme='text'
      size='small'
      onClick={onUndo}
      disabled={!canUndo || isBusy}
      title='Undo (Ctrl+Z)'
    >
      Undo
    </Button>
    <Button
      theme='text'
      size='small'
      onClick={onRedo}
      disabled={!canRedo || isBusy}
      title='Redo (Ctrl+Shift+Z)'
    >
      Redo
    </Button>
    <Button
      theme='outline'
      size='small'
      onClick={onDiscard}
      disabled={isBusy}
    >
      {count ? 'Discard changes' : 'Stop editing'}
    </Button>
    <Button
      theme='primary'
      size='small'
      onClick={onReview}
      disabled={!count || isBusy}
    >
      Review changes
    </Button>
  </div>
)

export default DependencyEditBar
