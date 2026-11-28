import { ChangeEvent, FC, useMemo, useState } from 'react'
import Button from 'components/base/forms/Button'
import Input from 'components/base/forms/Input'
import Icon from 'components/icons/Icon'
import { LeftPanelIcon } from './ExplorerIcons'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { statusLabel } from './dependencyExplorerUtils'
import { FEATURE_DRAG_TYPE, statusColour } from './graphTheme'
import { filterPalette } from './explorerCreate'

type FeaturePaletteProps = {
  features: FeatureEnvironmentDependencyState[]
  connectedIds: Set<number>
  onCanvasIds: Set<number>
  canCreate: boolean
  onCreateFeature: () => void
  onAdd: (featureId: number) => void
  onRemove: (featureId: number) => void
  onSelect: (featureId: number) => void
  onCollapse?: () => void
}

type PaletteFilter = 'all' | 'unconnected' | 'connected'

const FeaturePalette: FC<FeaturePaletteProps> = ({
  canCreate,
  connectedIds,
  features,
  onAdd,
  onCanvasIds,
  onCollapse,
  onCreateFeature,
  onRemove,
  onSelect,
}) => {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<PaletteFilter>('all')
  const visible = useMemo(
    () =>
      filterPalette(features, search, connectedIds, filter).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    [features, search, filter, connectedIds],
  )

  return (
    <aside
      className='dependency-explorer-palette'
      aria-label='Features in this environment'
    >
      <div className='dependency-explorer-sidebar-header'>
        <h6 className='mb-0'>Features</h6>
        {onCollapse && (
          <Button
            theme='text'
            size='xSmall'
            onClick={onCollapse}
            aria-label='Collapse feature list'
            title='Collapse feature list'
          >
            <LeftPanelIcon width={16} height={16} />
          </Button>
        )}
      </div>
      <Button
        theme='outline'
        className='w-100 mb-2 dependency-explorer-create-btn'
        onClick={onCreateFeature}
        disabled={!canCreate}
        title={
          canCreate
            ? 'Opens Flagsmith’s Create Feature form. This creates a real flag.'
            : 'You need permission to create features'
        }
        data-test='explorer-create-feature-btn'
      >
        <Icon name='plus' width={14} height={14} fill='currentColor' className='me-1' />
        Create feature
      </Button>
      <Input
        search
        value={search}
        onChange={(e: ChangeEvent<HTMLInputElement>) =>
          setSearch(e.target.value)
        }
        placeholder='Search features…'
        aria-label='Search features'
        className='mb-2'
      />
      <div className='dependency-explorer-palette-section'>
        <select
          className='form-select form-select-sm border-0 bg-transparent px-0'
          value={filter}
          onChange={(e) => setFilter(e.target.value as PaletteFilter)}
          aria-label='Show features'
        >
          <option value='all'>All features ({features.length})</option>
          <option value='unconnected'>Not on graph</option>
          <option value='connected'>On graph</option>
        </select>
      </div>
      <ul className='list-unstyled mb-2 dependency-explorer-palette-list'>
        {visible.map((feature) => {
          const connected = connectedIds.has(feature.id)
          const onCanvas = onCanvasIds.has(feature.id) || connected
          return (
            <li
              key={feature.id}
              className='dependency-explorer-palette-row'
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(FEATURE_DRAG_TYPE, String(feature.id))
                e.dataTransfer.effectAllowed = 'copy'
              }}
              title='Drag onto the canvas to show this existing flag. That does not create a flag or a relationship.'
            >
              <span className='dependency-explorer-grip' aria-hidden />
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
              {onCanvas ? (
                connected ? (
                  <span title='Already in a relationship on the graph'>
                    <Icon name='checkmark' width={14} height={14} />
                  </span>
                ) : (
                  <Button
                    theme='text'
                    size='xSmall'
                    onClick={() => onRemove(feature.id)}
                    aria-label={`Take ${feature.name} off the canvas`}
                    title='Remove from canvas (does not delete the flag)'
                  >
                    <Icon name='close' width={12} height={12} />
                  </Button>
                )
              ) : (
                <Button
                  theme='text'
                  size='xSmall'
                  onClick={() => onAdd(feature.id)}
                  aria-label={`Show ${feature.name} on the canvas`}
                  title='Place on canvas (does not create a relationship)'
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
      <p className='text-muted small mb-0'>
        Drag existing features onto the canvas. Create feature adds a real
        Flagsmith flag.
      </p>
    </aside>
  )
}

export default FeaturePalette
