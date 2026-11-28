import { FC, useMemo, useState } from 'react'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { statusLabel } from './dependencyExplorerUtils'
import { FEATURE_DRAG_TYPE, statusColour } from './graphTheme'

type FeaturePaletteProps = {
  features: FeatureEnvironmentDependencyState[]
  connectedIds: Set<number>
  onCanvasIds: Set<number>
  search: string
  onAdd: (featureId: number) => void
  onRemove: (featureId: number) => void
  onSelect: (featureId: number) => void
}

type PaletteFilter = 'all' | 'unconnected' | 'connected'

const FeaturePalette: FC<FeaturePaletteProps> = ({
  connectedIds,
  features,
  onAdd,
  onCanvasIds,
  onRemove,
  onSelect,
  search,
}) => {
  const [filter, setFilter] = useState<PaletteFilter>('all')
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return features
      .filter((feature) => feature.name.toLowerCase().includes(query))
      .filter((feature) => {
        if (filter === 'connected') return connectedIds.has(feature.id)
        if (filter === 'unconnected') return !connectedIds.has(feature.id)
        return true
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [features, search, filter, connectedIds])

  return (
    <aside
      className='dependency-explorer-palette border rounded p-2'
      aria-label='Features in this environment'
    >
      <div className='small fw-semibold mb-1'>Features</div>
      <p className='text-muted small mb-2'>
        Drag a flag onto the canvas to show it. That does not create a flag or a
        relationship.
      </p>
      <select
        className='form-select form-select-sm mb-2'
        value={filter}
        onChange={(e) => setFilter(e.target.value as PaletteFilter)}
        aria-label='Show features'
      >
        <option value='all'>All ({features.length})</option>
        <option value='unconnected'>Without relationships</option>
        <option value='connected'>With relationships</option>
      </select>
      <ul className='list-unstyled mb-0 dependency-explorer-palette-list'>
        {visible.map((feature) => {
          const connected = connectedIds.has(feature.id)
          const onCanvas = onCanvasIds.has(feature.id)
          const canDrag = !connected && !onCanvas
          return (
            <li
              key={feature.id}
              className='d-flex align-items-center gap-1 py-1'
              draggable={canDrag}
              onDragStart={(e) => {
                e.dataTransfer.setData(FEATURE_DRAG_TYPE, String(feature.id))
                e.dataTransfer.effectAllowed = 'copy'
              }}
              title={canDrag ? 'Drag onto the canvas' : feature.name}
            >
              <span
                className='rounded-circle d-inline-block flex-shrink-0'
                style={{
                  backgroundColor:
                    feature.effective_status === 'unknown'
                      ? 'transparent'
                      : statusColour[feature.effective_status],
                  border: `1px solid ${statusColour[feature.effective_status]}`,
                  height: 8,
                  width: 8,
                }}
                aria-label={statusLabel(feature.effective_status)}
                role='img'
              />
              <Button
                theme='text'
                size='xSmall'
                className='text-truncate me-auto text-start'
                onClick={() => onSelect(feature.id)}
                title={feature.name}
              >
                {feature.name}
              </Button>
              {connected ? (
                <span className='small text-muted'>On graph</span>
              ) : onCanvas ? (
                <Button
                  theme='text'
                  size='xSmall'
                  onClick={() => onRemove(feature.id)}
                  aria-label={`Take ${feature.name} off the canvas`}
                >
                  <Icon name='close' width={12} height={12} />
                </Button>
              ) : (
                <Button
                  theme='text'
                  size='xSmall'
                  onClick={() => onAdd(feature.id)}
                  aria-label={`Add ${feature.name} to the canvas`}
                  title='Add to canvas'
                >
                  <Icon name='plus' width={12} height={12} />
                </Button>
              )}
            </li>
          )
        })}
        {!visible.length && (
          <li className='small text-muted py-2'>No features match.</li>
        )}
      </ul>
    </aside>
  )
}

export default FeaturePalette
