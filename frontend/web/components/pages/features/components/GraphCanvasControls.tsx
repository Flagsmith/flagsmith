import { FC } from 'react'
import Button from 'components/base/forms/Button'

type GraphCanvasControlsProps = {
  zoomPercent: number
  onZoomIn: () => void
  onZoomOut: () => void
  onFit: () => void
  onResetLayout: () => void
  canResetLayout: boolean
}

const GraphCanvasControls: FC<GraphCanvasControlsProps> = ({
  canResetLayout,
  onFit,
  onResetLayout,
  onZoomIn,
  onZoomOut,
  zoomPercent,
}) => (
  <div
    className='dependency-explorer-canvas-controls d-flex align-items-center gap-1'
    role='toolbar'
    aria-label='Graph view controls'
  >
    <Button theme='outline' size='xSmall' onClick={onZoomOut} aria-label='Zoom out'>
      −
    </Button>
    <span className='small text-muted' style={{ minWidth: 40, textAlign: 'center' }}>
      {zoomPercent}%
    </span>
    <Button theme='outline' size='xSmall' onClick={onZoomIn} aria-label='Zoom in'>
      +
    </Button>
    <Button theme='outline' size='xSmall' onClick={onFit}>
      Fit to view
    </Button>
    <Button
      theme='outline'
      size='xSmall'
      onClick={onResetLayout}
      disabled={!canResetLayout}
      title='Put moved nodes back in their columns. Relationships are not affected.'
    >
      Reset layout
    </Button>
  </div>
)

export default GraphCanvasControls
