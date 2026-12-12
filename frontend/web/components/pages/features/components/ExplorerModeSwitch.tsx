import { FC } from 'react'
import Button from 'components/base/forms/Button'

export type ExplorerWorkspaceMode = 'explore' | 'edit' | 'simulate'

type ExplorerModeSwitchProps = {
  mode: ExplorerWorkspaceMode
  canEdit: boolean
  onChange: (mode: ExplorerWorkspaceMode) => void
}

const ExplorerModeSwitch: FC<ExplorerModeSwitchProps> = ({
  canEdit,
  mode,
  onChange,
}) => (
  <div
    className='dependency-explorer-mode-switch'
    role='group'
    aria-label='Explorer workspace mode'
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => e.stopPropagation()}
  >
    <Button
      type='button'
      theme={mode === 'explore' ? 'primary' : 'outline'}
      size='small'
      aria-pressed={mode === 'explore'}
      onClick={() => onChange('explore')}
    >
      Explore
    </Button>
    <Button
      type='button'
      theme={mode === 'edit' ? 'primary' : 'outline'}
      size='small'
      disabled={!canEdit}
      aria-pressed={mode === 'edit'}
      onClick={() => onChange('edit')}
      data-test='edit-dependencies-btn'
    >
      Edit
    </Button>
    <Button
      type='button'
      theme={mode === 'simulate' ? 'primary' : 'outline'}
      size='small'
      aria-pressed={mode === 'simulate'}
      onClick={() => onChange('simulate')}
    >
      Simulate
    </Button>
  </div>
)

export default ExplorerModeSwitch