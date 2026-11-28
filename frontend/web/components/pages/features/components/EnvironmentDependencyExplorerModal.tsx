import { FC, useEffect, useMemo, useState } from 'react'
import ModalDefault from 'components/modals/base/ModalDefault'
import useFormNotSavedModal from 'components/hooks/useFormNotSavedModal'
import { openConfirm } from 'components/modals/base/Modal'
import { useGetEnvironmentDependencyGraphQuery } from 'common/services/useFeatureDependency'
import { useHasPermission } from 'common/providers/Permission'
import { EnvironmentPermission } from 'common/types/permissions.types'
import Input from 'components/base/forms/Input'
import ErrorMessage from 'components/ErrorMessage'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import { getDependenciesMode } from 'components/modals/create-feature/tabs/FeatureDependenciesTab/dependenciesMode'
import { dependencyExplorerEmptyMessage } from './environmentDependencyGraph'
import EnvironmentDependencyGraphSvg, {
  GraphConnect,
} from './EnvironmentDependencyGraphSvg'
import FeaturePalette from './FeaturePalette'
import { nodeKey } from './environmentDependencyLayout'
import { Point } from './useGraphViewport'
import DependencyExplorerTable from './DependencyExplorerTable'
import DependencyEditBar from './DependencyEditBar'
import DependencyChangesReview from './DependencyChangesReview'
import SelectedEdgePanel from './SelectedEdgePanel'
import SelectedFeaturePanel from './SelectedFeaturePanel'
import { EdgeKey, edgeKey, reconnectedKey } from './dependencyDraft'
import { FEATURE_DRAG_TYPE } from './graphTheme'
import { useDependencyDraft } from './useDependencyDraft'
import {
  DependencyExplorerFilter,
  buildExplorerTableRows,
  featureStateMap,
  filterDependencyEdgesAdvanced,
} from './dependencyExplorerUtils'

type ExplorerView = 'graph' | 'table'

type EnvironmentDependencyExplorerModalProps = {
  environmentId: string
  environmentName: string
  requiresChangeRequests: boolean
  isVersioned: boolean
  isOpen: boolean
  toggle: () => void
  onSelectFeature: (featureId: number) => void
  onOpenFeatureEditor: (featureId: number) => void
}

const FILTER_OPTIONS: { value: DependencyExplorerFilter; label: string }[] = [
  { label: 'All connected', value: 'all' },
  { label: 'Blocked', value: 'blocked' },
  { label: 'Enabled', value: 'enabled' },
  { label: 'Disabled', value: 'disabled' },
  { label: 'Prerequisites', value: 'prerequisites' },
  { label: 'Dependents', value: 'dependents' },
]

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))

const EnvironmentDependencyExplorerModal: FC<
  EnvironmentDependencyExplorerModalProps
> = ({
  environmentId,
  environmentName,
  isOpen,
  isVersioned,
  onOpenFeatureEditor,
  requiresChangeRequests,
  toggle,
}) => {
  const [filterText, setFilterText] = useState('')
  const [stateFilter, setStateFilter] =
    useState<DependencyExplorerFilter>('all')
  const [view, setView] = useState<ExplorerView>('graph')
  const [selectedFeatureId, setSelectedFeatureId] = useState<number | null>(
    null,
  )
  const [selectedEdge, setSelectedEdge] = useState<EdgeKey | null>(null)
  const [isReviewing, setIsReviewing] = useState(false)
  const [isExpanded, setIsExpanded] = useState(true)
  const [paletteOpen, setPaletteOpen] = useState(true)
  const [detailsOpen, setDetailsOpen] = useState(true)
  // Canvas-only state: features shown without relationships, and moved nodes.
  // Neither changes any flag or relationship, and neither is saved.
  const [extraIds, setExtraIds] = useState<number[]>([])
  const [positions, setPositions] = useState<Record<string, Point>>({})

  const { data, isError, isLoading } = useGetEnvironmentDependencyGraphQuery(
    { environmentId },
    { skip: !isOpen },
  )
  const draft = useDependencyDraft(environmentId, data)

  // Route changes (such as switching environment) and closing the tab ask
  // before losing a draft with changes.
  const [DirtyFormModal, setIsDirty] = useFormNotSavedModal({
    onDiscard: draft.discard,
    warningMessage:
      'Your pending dependency changes have not been applied. Leave and discard them?',
  })
  useEffect(() => {
    setIsDirty(draft.count > 0)
  }, [draft.count, setIsDirty])

  const mode = getDependenciesMode(requiresChangeRequests, isVersioned)
  const { permission: canManage } = useHasPermission({
    id: environmentId,
    level: 'environment',
    permission: EnvironmentPermission.MANAGE_SEGMENT_OVERRIDES,
  })
  const canEdit = mode === 'direct' && !!canManage

  const states = useMemo(() => featureStateMap(draft.states), [draft.states])
  const explorerGraph = useMemo(
    () => ({ edges: draft.edges, features: draft.states }),
    [draft.edges, draft.states],
  )
  const filteredEdges = useMemo(
    () =>
      filterDependencyEdgesAdvanced(
        draft.edges,
        stateFilter,
        explorerGraph,
        filterText,
        states,
      ),
    [draft.edges, stateFilter, explorerGraph, filterText, states],
  )
  const tableRows = useMemo(
    () => buildExplorerTableRows(filteredEdges, states),
    [filteredEdges, states],
  )

  const selectedState =
    selectedFeatureId !== null ? states.get(selectedFeatureId) : undefined

  const connectedIds = useMemo(
    () =>
      new Set(
        draft.edges.flatMap((edge) => [edge.feature.id, edge.prerequisite.id]),
      ),
    [draft.edges],
  )
  const onCanvasIds = useMemo(() => new Set(extraIds), [extraIds])
  const addToCanvas = (featureId: number, at?: Point) => {
    setExtraIds((ids) => (ids.includes(featureId) ? ids : [...ids, featureId]))
    if (at) {
      setPositions((current) => ({
        ...current,
        [nodeKey('unconnected', featureId)]: at,
      }))
    }
  }
  const removeFromCanvas = (featureId: number) => {
    setExtraIds((ids) => ids.filter((id) => id !== featureId))
    if (selectedFeatureId === featureId) setSelectedFeatureId(null)
  }
  const connect: GraphConnect | undefined = draft.isEditing
    ? {
        canConnect: draft.canConnect,
        onConnect: (featureId, prerequisiteId) => {
          draft.addEdge(featureId, prerequisiteId)
          setSelectedEdge(edgeKey(featureId, prerequisiteId))
          setSelectedFeatureId(null)
        },
        canReconnect: draft.canReconnect,
        onReconnect: (key, prerequisiteId) => reconnect(key, prerequisiteId),
        onRefused: (message) => toast(message, 'danger'),
      }
    : undefined

  // While editing: Delete or Backspace removes the selected relationship,
  // Ctrl/Cmd+Z undoes, and Ctrl/Cmd+Shift+Z or Ctrl+Y redoes. Never while
  // typing, so text fields keep their own shortcuts.
  useEffect(() => {
    if (!isOpen || !draft.isEditing || isReviewing) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return
      const key = event.key.toLowerCase()
      const withModifier = event.ctrlKey || event.metaKey
      if (withModifier && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) draft.redo()
        else draft.undo()
        return
      }
      if (withModifier && key === 'y') {
        event.preventDefault()
        draft.redo()
        return
      }
      if ((key === 'delete' || key === 'backspace') && selectedEdge) {
        event.preventDefault()
        draft.removeEdge(selectedEdge)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isOpen, draft, selectedEdge, isReviewing])

  const selectFeature = (featureId: number) => {
    setSelectedFeatureId(featureId)
    setSelectedEdge(null)
  }
  const selectEdge = (key: EdgeKey) => {
    setSelectedEdge(key)
    setSelectedFeatureId(null)
  }
  const clearSelection = () => {
    setSelectedFeatureId(null)
    setSelectedEdge(null)
  }
  function reconnect(key: EdgeKey, prerequisiteId: number) {
    const check = draft.reconnect(key, prerequisiteId)
    if (check.ok) selectEdge(reconnectedKey(key, prerequisiteId))
    else toast(check.message, 'danger')
  }

  const leaveEditing = () => {
    draft.discard()
    setIsReviewing(false)
  }
  const confirmDiscard = (onDiscarded: () => void) => {
    if (!draft.count) {
      leaveEditing()
      onDiscarded()
      return
    }
    openConfirm({
      body: 'Your pending dependency changes have not been applied and will be lost.',
      destructive: true,
      noText: 'Keep editing',
      onYes: () => {
        leaveEditing()
        onDiscarded()
      },
      title: 'Discard dependency changes?',
      yesText: 'Discard',
    })
  }
  const close = () => confirmDiscard(toggle)

  const apply = async () => {
    if (await draft.apply()) {
      setIsReviewing(false)
      clearSelection()
      toast('Dependency changes applied')
    }
  }

  const summary = data?.summary
  const draftRelationships = draft.edges.filter(
    (edge) =>
      draft.edgeStatus(edgeKey(edge.feature.id, edge.prerequisite.id)) !==
      'removed',
  )
  const cards = summary
    ? [
        {
          help: 'Features with an environment-level state in this environment.',
          label: 'Features',
          value: summary.total_features,
        },
        {
          help: 'Features that require, or are required by, another feature.',
          label: 'Connected',
          value: draft.isEditing
            ? new Set(
                draftRelationships.flatMap((edge) => [
                  edge.feature.id,
                  edge.prerequisite.id,
                ]),
              ).size
            : summary.connected_features,
        },
        {
          help: 'Prerequisite relationships between features.',
          label: 'Relationships',
          value: draft.isEditing
            ? draftRelationships.length
            : summary.relationship_count,
        },
        {
          help: 'Features turned on that cannot serve as enabled, because a prerequisite is off.',
          label: 'Blocked',
          value: draft.isEditing
            ? draft.states.filter((s) => s.effective_status === 'blocked')
                .length
            : summary.blocked_features,
        },
      ]
    : []

  const resolvedEnvName =
    data?.environment?.name || environmentName || 'Unknown environment'
  const emptyMessage = dependencyExplorerEmptyMessage(
    draft.edges.length,
    filteredEdges.length,
  )
  const showGraph = !!filteredEdges.length || !!extraIds.length
  // An undo can take away the selected relationship.
  const shownEdge =
    selectedEdge &&
    draft.edges.some(
      (edge) => edgeKey(edge.feature.id, edge.prerequisite.id) === selectedEdge,
    )
      ? selectedEdge
      : null
  const inThreePanes = view === 'graph'

  const details = (
    <>
      {shownEdge && (
        <SelectedEdgePanel
          edge={shownEdge}
          status={draft.edgeStatus(shownEdge)}
          states={states}
          nameOf={draft.nameOf}
          isEditing={draft.isEditing}
          onRemove={() => draft.removeEdge(shownEdge)}
          onRestore={() => draft.restoreEdge(shownEdge)}
          onClear={clearSelection}
          onSelectFeature={selectFeature}
          canReconnect={(prerequisiteId) =>
            draft.canReconnect(shownEdge, prerequisiteId)
          }
          onReconnect={(prerequisiteId) => reconnect(shownEdge, prerequisiteId)}
        />
      )}
      {selectedState && (
        <SelectedFeaturePanel
          key={selectedState.id}
          environmentId={environmentId}
          feature={selectedState}
          edges={draft.edges}
          states={states}
          draft={draft}
          onClear={clearSelection}
          onOpenFeature={onOpenFeatureEditor}
          onSelectFeature={selectFeature}
        />
      )}
      {inThreePanes && !shownEdge && !selectedState && (
        <p className='text-muted small border rounded p-3 mt-3 mb-0'>
          Select a feature or a relationship to see its details.
        </p>
      )}
    </>
  )

  return (
    <ModalDefault
      title='Dependency explorer'
      isOpen={isOpen}
      toggle={close}
      onDismiss={close}
      className={`side-modal dependency-explorer-modal ${
        isExpanded ? 'dependency-explorer-modal--expanded' : ''
      }`}
    >
      <DirtyFormModal />
      <div className='dependency-explorer-header'>
        <div className='dependency-explorer-meta'>
          <span title={resolvedEnvName}>{resolvedEnvName}</span>
          <span className='dependency-explorer-sep' aria-hidden>
            ·
          </span>
          <span
            aria-live='polite'
            title={
              draft.isEditing
                ? 'Changes stay in this draft until you review and apply them.'
                : 'Inspecting dependencies does not change any flag values.'
            }
          >
            {draft.isEditing ? 'Editing draft' : 'Read-only'}
          </span>
        </div>
        {!!cards.length && (
          <div
            className='dependency-explorer-stats'
            role='group'
            aria-label='Dependency statistics'
          >
            {cards.map((card, index) => (
              <span key={card.label}>
                {index > 0 && (
                  <span className='dependency-explorer-sep' aria-hidden>
                    ·
                  </span>
                )}
                <span
                  className={
                    card.label === 'Blocked'
                      ? 'dependency-explorer-stat-blocked'
                      : undefined
                  }
                  title={card.help}
                >
                  {card.label}{' '}
                  <strong>
                    {card.value}
                    {draft.isEditing && card.label !== 'Features' ? '*' : ''}
                  </strong>
                </span>
              </span>
            ))}
          </div>
        )}
        <div className='dependency-explorer-header-actions'>
          <Button
            theme='text'
            size='small'
            onClick={() => setIsExpanded((value) => !value)}
            aria-pressed={isExpanded}
          >
            {isExpanded ? 'Exit full screen' : 'Full screen'}
          </Button>
          {!draft.isEditing && canEdit && (
            <Button
              theme='primary'
              size='small'
              onClick={draft.start}
              disabled={isLoading || isError}
              data-test='edit-dependencies-btn'
            >
              Edit dependencies
            </Button>
          )}
        </div>
      </div>
      {(!canEdit && mode !== 'direct') ||
      (!canEdit && mode === 'direct' && canManage === false) ? (
        <p className='text-muted small mb-2'>
          {mode === 'changeRequest' &&
            'This environment requires change requests; stage dependency changes from a feature’s Dependencies tab.'}
          {mode === 'readOnly' &&
            'Dependency changes need feature versioning in this environment.'}
          {mode === 'direct' &&
            canManage === false &&
            'Editing dependencies needs the Manage segment overrides permission.'}
        </p>
      ) : null}

      {isReviewing ? (
        <DependencyChangesReview
          draft={draft}
          environmentName={resolvedEnvName}
          onBack={() => setIsReviewing(false)}
          onApply={apply}
        />
      ) : (
        <div className='dependency-explorer-fill'>
          <div className='dependency-explorer-toolbar d-flex flex-wrap align-items-center gap-2 mb-2'>
            <div className='flex-grow-1' style={{ minWidth: 160 }}>
              <Input
                value={filterText}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFilterText(e.target.value)
                }
                placeholder='Search features…'
                aria-label='Search features'
              />
            </div>
            <select
              className='form-select'
              style={{ height: 44, width: 180 }}
              value={stateFilter}
              onChange={(e) =>
                setStateFilter(e.target.value as DependencyExplorerFilter)
              }
              aria-label='Filter by feature state'
            >
              {FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {(filterText || stateFilter !== 'all') && (
              <Button
                theme='text'
                size='small'
                onClick={() => {
                  setFilterText('')
                  setStateFilter('all')
                }}
              >
                Reset
              </Button>
            )}
            <div className='btn-group' role='group' aria-label='Explorer view'>
              <Button
                type='button'
                theme={view === 'graph' ? 'primary' : 'outline'}
                size='small'
                onClick={() => setView('graph')}
              >
                Graph
              </Button>
              <Button
                type='button'
                theme={view === 'table' ? 'primary' : 'outline'}
                size='small'
                onClick={() => setView('table')}
              >
                Table
              </Button>
            </div>
          </div>

          {draft.isEditing && (
            <div className='d-flex flex-wrap align-items-center gap-2 mb-3'>
              <label
                htmlFor='dependency-explorer-feature-picker'
                className='small fw-semibold mb-0'
              >
                Add a relationship for
              </label>
              <select
                id='dependency-explorer-feature-picker'
                className='form-select'
                style={{ maxWidth: 320 }}
                value={selectedFeatureId ?? ''}
                onChange={(e) =>
                  e.target.value
                    ? selectFeature(Number(e.target.value))
                    : clearSelection()
                }
              >
                <option value=''>Choose any feature…</option>
                {[...draft.states]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((feature) => (
                    <option key={feature.id} value={feature.id}>
                      {feature.name}
                    </option>
                  ))}
              </select>
            </div>
          )}

          {isLoading && (
            <div className='text-muted py-5 text-center' aria-live='polite'>
              Loading dependency graph…
            </div>
          )}
          {isError && (
            <ErrorMessage error='Could not load the dependency graph for this environment.' />
          )}
          {!isLoading && !isError && (
            <>
              {view === 'graph' ? (
                <div
                  className={`dependency-explorer-workspace ${
                    inThreePanes ? 'dependency-explorer-workspace--three' : ''
                  } ${!paletteOpen ? 'dependency-explorer-workspace--no-palette' : ''} ${
                    !detailsOpen ? 'dependency-explorer-workspace--no-details' : ''
                  }`}
                >
                  {paletteOpen ? (
                    <div className='dependency-explorer-workspace-palette'>
                      <div className='d-flex justify-content-end'>
                        <Button
                          theme='text'
                          size='xSmall'
                          onClick={() => setPaletteOpen(false)}
                          aria-label='Collapse feature list'
                        >
                          <Icon name='chevron-left' width={14} height={14} />
                        </Button>
                      </div>
                      <FeaturePalette
                        features={draft.states}
                        connectedIds={connectedIds}
                        onCanvasIds={onCanvasIds}
                        search={filterText}
                        onAdd={(featureId) => addToCanvas(featureId)}
                        onRemove={removeFromCanvas}
                        onSelect={(featureId) => {
                          if (!connectedIds.has(featureId)) addToCanvas(featureId)
                          selectFeature(featureId)
                        }}
                      />
                    </div>
                  ) : (
                    <Button
                      theme='outline'
                      size='xSmall'
                      className='dependency-explorer-rail'
                      onClick={() => setPaletteOpen(true)}
                      aria-label='Show feature list'
                    >
                      <Icon name='chevron-right' width={14} height={14} />
                    </Button>
                  )}
                  <div className='dependency-explorer-workspace-canvas'>
                    {showGraph ? (
                      <EnvironmentDependencyGraphSvg
                        edges={filteredEdges}
                        features={draft.states}
                        selectedFeatureId={selectedFeatureId}
                        onSelectFeature={selectFeature}
                        selectedEdgeKey={shownEdge}
                        onSelectEdge={selectEdge}
                        edgeStatus={
                          draft.isEditing ? draft.edgeStatus : undefined
                        }
                        extraFeatureIds={extraIds}
                        positions={positions}
                        onMoveNode={(key, at) =>
                          setPositions((current) => ({ ...current, [key]: at }))
                        }
                        onResetLayout={() => setPositions({})}
                        connect={connect}
                        onDropFeature={addToCanvas}
                      />
                    ) : (
                      <div
                        className='text-muted py-4 text-center border rounded'
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          const featureId = Number(
                            e.dataTransfer.getData(FEATURE_DRAG_TYPE),
                          )
                          if (featureId) addToCanvas(featureId)
                        }}
                      >
                        {emptyMessage} Add features from the list to see them
                        here.
                      </div>
                    )}
                  </div>
                  {inThreePanes && detailsOpen && (
                    <div className='dependency-explorer-workspace-details'>
                      <div className='d-flex justify-content-end'>
                        <Button
                          theme='text'
                          size='xSmall'
                          onClick={() => setDetailsOpen(false)}
                          aria-label='Collapse details'
                        >
                          <Icon name='chevron-right' width={14} height={14} />
                        </Button>
                      </div>
                      {details}
                    </div>
                  )}
                  {inThreePanes && !detailsOpen && (
                    <Button
                      theme='outline'
                      size='xSmall'
                      className='dependency-explorer-rail'
                      onClick={() => setDetailsOpen(true)}
                      aria-label='Show details'
                    >
                      <Icon name='chevron-left' width={14} height={14} />
                    </Button>
                  )}
                </div>
              ) : !filteredEdges.length ? (
                <div className='text-muted py-4 text-center'>
                  {emptyMessage}
                </div>
              ) : (
                <DependencyExplorerTable
                  rows={tableRows}
                  onSelectFeature={selectFeature}
                  edgeStatus={draft.isEditing ? draft.edgeStatus : undefined}
                  onRemoveEdge={draft.isEditing ? draft.removeEdge : undefined}
                  onRestoreEdge={
                    draft.isEditing ? draft.restoreEdge : undefined
                  }
                />
              )}

              {data?.limitations?.includes(
                'identity_overrides_not_evaluated',
              ) && (
                <p className='text-muted small mt-3 mb-0'>
                  Identity and segment overrides are not evaluated in this
                  view – states reflect environment-level configuration only.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {draft.isEditing && !isReviewing && (
        <DependencyEditBar
          count={draft.count}
          isBusy={draft.isApplying}
          canUndo={draft.canUndo}
          canRedo={draft.canRedo}
          onUndo={draft.undo}
          onRedo={draft.redo}
          onDiscard={() => confirmDiscard(clearSelection)}
          onReview={() => setIsReviewing(true)}
        />
      )}
    </ModalDefault>
  )
}

export default EnvironmentDependencyExplorerModal
