import { FC } from 'react'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'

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
    className='dependency-explorer-canvas-controls'
    role='toolbar'
    aria-label='Graph view controls'
  >
    <IconButton
      aria-label='Zoom out'
      title='Zoom out'
      variant='ghost'
      size='small'
      onClick={onZoomOut}
    >
      −
    </IconButton>
    <span className='dependency-explorer-zoom-label' aria-live='polite'>
      {zoomPercent}%
    </span>
    <IconButton
      aria-label='Zoom in'
      title='Zoom in'
      variant='ghost'
      size='small'
      onClick={onZoomIn}
    >
      +
    </IconButton>
    <span className='dependency-explorer-canvas-controls-sep' aria-hidden />
    <IconButton
      aria-label='Fit to view'
      title='Fit to view'
      variant='ghost'
      size='small'
      onClick={onFit}
    >
      <Icon name='expand' width={14} height={14} />
    </IconButton>
    <IconButton
      aria-label='Reset layout'
      title='Put moved nodes back in their columns. Relationships are not affected.'
      variant='ghost'
      size='small'
      onClick={onResetLayout}
      disabled={!canResetLayout}
    >
      <Icon name='refresh' width={14} height={14} />
    </IconButton>
  </div>
)

export default GraphCanvasControls
