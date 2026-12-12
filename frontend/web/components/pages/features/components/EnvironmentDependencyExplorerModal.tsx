import { ChangeEvent, FC, useEffect, useMemo, useRef, useState } from 'react'
import { useHistory } from 'react-router-dom'
import ModalDefault, { setModalTitle } from 'components/modals/base/ModalDefault'
import useFormNotSavedModal from 'components/hooks/useFormNotSavedModal'
import { openConfirm, openModal2 } from 'components/modals/base/Modal'
import CreateFlagModal from 'components/modals/create-feature'
import FeatureListStore from 'common/stores/feature-list-store'
import { useGetEnvironmentDependencyGraphQuery } from 'common/services/useFeatureDependency'
import { useHasPermission } from 'common/providers/Permission'
import {
  EnvironmentPermission,
  ProjectPermission,
} from 'common/types/permissions.types'
import Input from 'components/base/forms/Input'
import ErrorMessage from 'components/ErrorMessage'
import Button from 'components/base/forms/Button'
import IconButton from 'components/base/IconButton'
import {
  LeftPanelIcon,
  MaximizeIcon,
  RestoreIcon,
  RightPanelIcon,
} from './ExplorerIcons'
import { getDependenciesMode } from 'components/modals/create-feature/tabs/FeatureDependenciesTab/dependenciesMode'
import { dependencyExplorerEmptyMessage } from './environmentDependencyGraph'
import EnvironmentDependencyGraphSvg, {
  DependencyGraphViewportApi,
  GraphConnect,
} from './EnvironmentDependencyGraphSvg'
import FeaturePalette from './FeaturePalette'
import ConnectTargetPicker from './ConnectTargetPicker'
import { nodeKey } from './environmentDependencyLayout'
import { Point, Viewport } from './useGraphViewport'
import {
  directRelationshipEdges,
  relationshipFocusSummary,
} from './dependencyExplorerFocus'
import { FocusRelationshipsIcon } from './ExplorerIcons'
import DependencyExplorerTable from './DependencyExplorerTable'
import DependencyEditBar from './DependencyEditBar'
import DependencyChangesReview from './DependencyChangesReview'
import SelectedEdgePanel from './SelectedEdgePanel'
import SelectedFeaturePanel from './SelectedFeaturePanel'
import DependencyHealthPanel from './DependencyHealthPanel'
import { EdgeKey, edgeKey, parseEdgeKey, reconnectedKey } from './dependencyDraft'
import { FEATURE_DRAG_TYPE } from './graphTheme'
import { useDependencyDraft } from './useDependencyDraft'
import {
  PendingExplorerCreate,
  planAfterCreatedFeature,
} from './explorerCreate'
import {
  DependencyExplorerFilter,
  buildExplorerTableRows,
  featureStateMap,
  filterDependencyEdgesAdvanced,
  configuredLabel,
  isPrerequisiteFeaturePanel,
  statusLabel,
} from './dependencyExplorerUtils'
import SimulationDependencyTable from './SimulationDependencyTable'
import ExplorerModeSwitch, {
  ExplorerWorkspaceMode,
} from './ExplorerModeSwitch'
import SimulationPalette from './SimulationPalette'
import SimulationSummaryPanel from './SimulationSummaryPanel'
import { useDependencySimulation } from './useDependencySimulation'
import { edgesForAffectedSubgraph } from './dependencySimulation'

type ExplorerView = 'graph' | 'table'

type EnvironmentDependencyExplorerModalProps = {
  environmentId: string
  environmentName: string
  projectId: number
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

const NO_GRAPH_EXTRAS: number[] = []

const EnvironmentDependencyExplorerModal: FC<
  EnvironmentDependencyExplorerModalProps
> = ({
  environmentId,
  environmentName,
  isOpen,
  isVersioned,
  onOpenFeatureEditor,
  projectId,
  requiresChangeRequests,
  toggle,
}) => {
  const history = useHistory()
  const [filterText, setFilterText] = useState('')
  const [stateFilter, setStateFilter] =
    useState<DependencyExplorerFilter>('all')
  const [view, setView] = useState<ExplorerView>('graph')
  const [selectedFeatureId, setSelectedFeatureId] = useState<number | null>(
    null,
  )
  const [selectedEdge, setSelectedEdge] = useState<EdgeKey | null>(null)
  const [isReviewing, setIsReviewing] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(true)
  const [detailsOpen, setDetailsOpen] = useState(true)
  // Canvas-only state: features shown without relationships, and moved nodes.
  // Neither changes any flag or relationship, and neither is saved.
  const [extraIds, setExtraIds] = useState<number[]>([])
  const [positions, setPositions] = useState<Record<string, Point>>({})
  const [focusFeatureRequest, setFocusFeatureRequest] = useState<{
    featureId: number
    nonce: number
  } | null>(null)
  const [relationshipFocusId, setRelationshipFocusId] = useState<number | null>(
    null,
  )
  const [fitContentRequest, setFitContentRequest] = useState(0)
  const graphViewportApi = useRef<DependencyGraphViewportApi | null>(null)
  const relationshipFocusRestore = useRef<{
    positions: Record<string, Point>
    extraIds: number[]
    filterText: string
    stateFilter: DependencyExplorerFilter
    viewport: Viewport
  } | null>(null)

  const { currentData: graph, isError, isLoading, refetch } =
    useGetEnvironmentDependencyGraphQuery(
      { environmentId },
      { skip: !isOpen },
    )
  const draft = useDependencyDraft(environmentId, graph)
  const liveGraphFeatures = useMemo(() => graph?.features ?? [], [graph?.features])
  const liveGraphEdges = useMemo(() => graph?.edges ?? [], [graph?.edges])
  const simulation = useDependencySimulation(liveGraphFeatures, liveGraphEdges)
  const [workspaceMode, setWorkspaceMode] =
    useState<ExplorerWorkspaceMode>('explore')
  const draftRef = useRef(draft)
  draftRef.current = draft
  const pendingCreate = useRef<PendingExplorerCreate | null>(null)
  const [connectPick, setConnectPick] = useState<{
    fromId: number
    clientX: number
    clientY: number
    reconnectKey?: EdgeKey
  } | null>(null)
  const [canvasMenu, setCanvasMenu] = useState<{
    x: number
    y: number
  } | null>(null)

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
  const { permission: canCreateFeature } = useHasPermission({
    id: projectId,
    level: 'project',
    permission: ProjectPermission.CREATE_FEATURE,
  })
  const canEdit = mode === 'direct' && !!canManage
  const canCreate = !!canCreateFeature

  const displayFeatures =
    workspaceMode === 'simulate' ? simulation.simulatedStates : draft.states
  const states = useMemo(() => featureStateMap(displayFeatures), [displayFeatures])
  const liveStates = useMemo(
    () => featureStateMap(liveGraphFeatures),
    [liveGraphFeatures],
  )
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
  const relationshipFocusEdges = useMemo(() => {
    if (relationshipFocusId === null) return []
    const isDraftEdgeVisible = (featureId: number, prerequisiteId: number) =>
      draft.edgeStatus(edgeKey(featureId, prerequisiteId)) !== 'removed'
    return directRelationshipEdges(relationshipFocusId, draft.edges, (edge) =>
      isDraftEdgeVisible(edge.feature.id, edge.prerequisite.id),
    )
  }, [relationshipFocusId, draft.edges, draft.count])
  const relationshipFocusStats = useMemo(() => {
    if (relationshipFocusId === null) return null
    return relationshipFocusSummary(
      relationshipFocusId,
      draft.edges,
      (edge) =>
        draft.edgeStatus(edgeKey(edge.feature.id, edge.prerequisite.id)) !==
        'removed',
    )
  }, [relationshipFocusId, draft.edges, draft.count])
  const simulateGraphEdges = useMemo(() => {
    if (workspaceMode !== 'simulate') return liveGraphEdges
    if (simulation.affectedView && simulation.isActive) {
      return edgesForAffectedSubgraph(
        liveGraphEdges,
        simulation.impact.affectedFeatureIds,
      )
    }
    return liveGraphEdges
  }, [
    workspaceMode,
    liveGraphEdges,
    simulation.affectedView,
    simulation.isActive,
    simulation.impact.affectedFeatureIds,
  ])
  const graphEdges =
    workspaceMode === 'simulate'
      ? simulateGraphEdges
      : relationshipFocusId !== null
        ? relationshipFocusEdges
        : filteredEdges
  const graphExtraIds =
    workspaceMode === 'simulate'
      ? NO_GRAPH_EXTRAS
      : relationshipFocusId !== null
        ? relationshipFocusEdges.length === 0
          ? [relationshipFocusId]
          : NO_GRAPH_EXTRAS
        : extraIds
  const tableRows = useMemo(
    () => buildExplorerTableRows(filteredEdges, states),
    [filteredEdges, states],
  )
  const simulationModifiedIds = useMemo(
    () => new Set(Object.keys(simulation.overrides).map(Number)),
    [simulation.overrides],
  )
  const simulationNodeCaptions = useMemo(() => {
    if (workspaceMode !== 'simulate') return new Map<number, string>()
    const map = new Map<number, string>()
    for (const item of simulation.impact.features) {
      if (item.category === 'newly_blocked') {
        map.set(
          item.id,
          `Newly blocked · ${statusLabel(item.liveEffective)} → ${statusLabel(item.simulatedEffective)}`,
        )
      } else if (item.category === 'newly_unblocked') {
        map.set(
          item.id,
          `Newly unblocked · ${statusLabel(item.liveEffective)} → ${statusLabel(item.simulatedEffective)}`,
        )
      } else if (item.liveEffective !== item.simulatedEffective) {
        map.set(
          item.id,
          `${statusLabel(item.liveEffective)} → ${statusLabel(item.simulatedEffective)}`,
        )
      }
    }
    for (const id of simulationModifiedIds) {
      if (map.has(id)) continue
      const live = liveStates.get(id)
      const sim = states.get(id)
      if (!live || !sim) continue
      map.set(
        id,
        `${configuredLabel(live.configured_enabled)} → ${configuredLabel(sim.configured_enabled)} · ${statusLabel(sim.effective_status)}`,
      )
    }
    return map
  }, [
    liveStates,
    simulation.impact.features,
    simulationModifiedIds,
    states,
    workspaceMode,
  ])

  const selectedState =
    selectedFeatureId !== null ? states.get(selectedFeatureId) : undefined
  const featureDetailsTitle = useMemo(() => {
    if (!selectedState) return 'Feature details'
    const statusOf = (key: EdgeKey) =>
      draft.isEditing ? draft.edgeStatus(key) : 'live'
    return isPrerequisiteFeaturePanel(selectedState.id, draft.edges, statusOf)
      ? 'Prerequisite feature'
      : 'Feature details'
  }, [selectedState, draft.edges, draft.isEditing, draft.edgeStatus])

  const relationshipSource =
    workspaceMode === 'simulate' ? liveGraphEdges : draft.edges
  const connectedIds = useMemo(
    () =>
      new Set(
        relationshipSource.flatMap((edge) => [
          edge.feature.id,
          edge.prerequisite.id,
        ]),
      ),
    [relationshipSource],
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
  const connect: GraphConnect | undefined =
    workspaceMode === 'edit' && draft.isEditing
    ? {
        canConnect: draft.canConnect,
        onConnect: (featureId, prerequisiteId) => {
          draft.addEdge(featureId, prerequisiteId)
          setSelectedEdge(null)
          setSelectedFeatureId(null)
        },
        canReconnect: draft.canReconnect,
        onReconnect: (key, prerequisiteId) => reconnect(key, prerequisiteId),
        onRefused: (message) => toast(message, 'danger'),
        onConnectEmpty: (fromId, client, reconnectKey) => {
          setCanvasMenu(null)
          setConnectPick({
            clientX: client.x,
            clientY: client.y,
            fromId,
            reconnectKey,
          })
        },
      }
    : undefined

  // While editing: Delete or Backspace removes the selected relationship,
  // Ctrl/Cmd+Z undoes, and Ctrl/Cmd+Shift+Z or Ctrl+Y redoes. Never while
  // typing, so text fields keep their own shortcuts.
  useEffect(() => {
    if (!isOpen || workspaceMode !== 'edit' || !draft.isEditing || isReviewing)
      return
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
    if (relationshipFocusId !== null) {
      setRelationshipFocusId(featureId)
      setPositions({})
      setFitContentRequest((value) => value + 1)
    }
  }
  const enterRelationshipFocus = (featureId: number) => {
    if (relationshipFocusId === null && graphViewportApi.current) {
      relationshipFocusRestore.current = {
        extraIds: [...extraIds],
        filterText,
        positions: { ...positions },
        stateFilter,
        viewport: graphViewportApi.current.captureViewport(),
      }
    }
    setView('graph')
    setRelationshipFocusId(featureId)
    setSelectedFeatureId(featureId)
    setSelectedEdge(null)
    setFocusFeatureRequest(null)
    setPositions({})
    setFitContentRequest((value) => value + 1)
  }
  const exitRelationshipFocus = () => {
    const snapshot = relationshipFocusRestore.current
    setRelationshipFocusId(null)
    if (snapshot) {
      setPositions(snapshot.positions)
      setExtraIds(snapshot.extraIds)
      setFilterText(snapshot.filterText)
      setStateFilter(snapshot.stateFilter)
      requestAnimationFrame(() =>
        graphViewportApi.current?.restoreViewport(snapshot.viewport),
      )
      relationshipFocusRestore.current = null
    }
  }
  const finishWorkspaceSwitch = (next: ExplorerWorkspaceMode) => {
    if (workspaceMode === 'simulate' && next !== 'simulate') simulation.resetAll()
    if (next === 'explore' || next === 'simulate') {
      if (draft.isEditing) draft.discard()
    }
    if (next === 'edit' && canEdit && !draft.isEditing) draft.start()
    if (next !== 'simulate') setRelationshipFocusId(null)
    if (next !== 'edit') setIsReviewing(false)
    setWorkspaceMode(next)
  }
  const applyWorkspaceMode = (next: ExplorerWorkspaceMode) => {
    if (next === workspaceMode) return
    if (next === 'simulate' && draft.isEditing && draft.count > 0) {
      openConfirm({
        body: 'Your dependency draft has not been applied. Discard it and enter Simulation mode?',
        onYes: () => finishWorkspaceSwitch('simulate'),
        title: 'Discard dependency changes?',
        yesText: 'Discard and simulate',
      })
      return
    }
    if (next === 'explore' && draft.isEditing && draft.count > 0) {
      openConfirm({
        body: 'Your dependency draft has not been applied. Discard it and return to Explore?',
        onYes: () => finishWorkspaceSwitch('explore'),
        title: 'Discard dependency changes?',
        yesText: 'Discard',
      })
      return
    }
    finishWorkspaceSwitch(next)
  }
  const enterSimulationForFeature = (featureId: number) => {
    const live = liveStates.get(featureId)
    if (live?.configured_enabled !== true) {
      return
    }
    finishWorkspaceSwitch('simulate')
    simulation.startWithFeatureOff(featureId)
    setView('graph')
    setDetailsOpen(true)
    setSelectedFeatureId(featureId)
    setSelectedEdge(null)
    setFitContentRequest((value) => value + 1)
  }
  const toggleSimulatedConfigured = (featureId: number, enabled: boolean) => {
    const live = liveStates.get(featureId)?.configured_enabled ?? null
    simulation.setSimulatedConfigured(featureId, enabled, live)
    setFitContentRequest((value) => value + 1)
  }
  const viewFeatureInGraph = (featureId: number) => {
    if (!connectedIds.has(featureId)) addToCanvas(featureId)
    setView('graph')
    setDetailsOpen(true)
    selectFeature(featureId)
    setFocusFeatureRequest({ featureId, nonce: Date.now() })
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
    if (check.ok) {
      setSelectedEdge(null)
      setSelectedFeatureId(null)
    } else toast(check.message, 'danger')
  }

  const openNativeCreate = (pending: PendingExplorerCreate) => {
    pendingCreate.current = pending
    openModal2(
      'New Feature',
      <CreateFlagModal
        environmentId={environmentId}
        history={history}
        projectId={projectId}
      />,
      'side-modal create-feature-modal',
      () => {
        if (pendingCreate.current === pending) pendingCreate.current = null
      },
    )
  }

  const requestCreateFeature = (pending: PendingExplorerCreate = {}) => {
    setCanvasMenu(null)
    setConnectPick(null)
    if (workspaceMode === 'simulate') {
      return
    }
    if (!canCreate) {
      toast('You need permission to create features', 'danger')
      return
    }
    openConfirm({
      body: (
        <div>
          <p>
            This opens Flagsmith’s Create Feature form and creates a real flag
            in this project. Placing a node on the canvas or drafting a
            relationship is separate.
          </p>
          <p className='mb-0'>
            New flags start disabled unless you enable them in the form.
            Discarding a dependency draft later will not delete the flag.
          </p>
        </div>
      ),
      noText: 'Cancel',
      onYes: () => openNativeCreate(pending),
      title: 'Create a real feature flag?',
      yesText: 'Continue',
    })
  }

  useEffect(() => {
    if (!isOpen) return undefined
    const onSaved = async (payload?: { createdFlag?: string }) => {
      const name = payload?.createdFlag
      const pending = pendingCreate.current
      if (!name || pending === null) return
      pendingCreate.current = null
      const result = await refetch()
      const created = result.data?.features.find((feature) => feature.name === name)
      if (!created) {
        toast('Feature created. Refresh the explorer if it is missing.')
        return
      }
      addToCanvas(created.id)
      selectFeature(created.id)
      const current = draftRef.current
      const plan = planAfterCreatedFeature(
        created.id,
        pending,
        current.isEditing,
        current.canConnect,
        current.canReconnect,
      )
      if (plan.kind === 'add') {
        current.addEdge(plan.featureId, plan.prerequisiteId)
        selectEdge(edgeKey(plan.featureId, plan.prerequisiteId))
        toast(
          'Flag created. A draft relationship was added — review and apply it to save.',
        )
      } else if (plan.kind === 'reconnect') {
        const check = current.reconnect(plan.key, plan.prerequisiteId)
        if (check.ok) selectEdge(reconnectedKey(plan.key, plan.prerequisiteId))
        toast(
          'Flag created. The draft relationship was updated — review and apply it to save.',
        )
      } else if (plan.kind === 'refused') {
        toast(
          `Flag created and placed on the canvas. ${plan.message}`,
          'danger',
        )
      } else {
        toast('Feature created and placed on the canvas.')
      }
    }
    FeatureListStore.on('saved', onSaved)
    return () => FeatureListStore.off('saved', onSaved)
  }, [isOpen, refetch])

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
      body: 'Your pending dependency changes have not been applied and will be lost. Feature flags you already created stay in the project.',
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

  const openFeatureEditor =
    workspaceMode === 'simulate' ? undefined : onOpenFeatureEditor

  const apply = async () => {
    if (await draft.apply()) {
      setIsReviewing(false)
      clearSelection()
      toast('Dependency changes applied')
    }
  }

  const summary = graph?.summary
  const draftRelationships = draft.edges.filter(
    (edge) =>
      draft.edgeStatus(edgeKey(edge.feature.id, edge.prerequisite.id)) !==
      'removed',
  )
  const cards =
    workspaceMode === 'simulate'
      ? [
          {
            help: 'Flags with a hypothetical configured state different from live.',
            label: 'Modified flags',
            value: simulation.impact.modifiedCount,
          },
          {
            help: 'Features that would become blocked in the simulation.',
            label: 'Newly blocked',
            value: simulation.impact.newlyBlocked.length,
          },
          {
            help: 'Features that would become effectively enabled.',
            label: 'Newly unblocked',
            value: simulation.impact.newlyUnblocked.length,
          },
          {
            help: 'Features whose effective status differs from live.',
            label: 'Effective changes',
            value: simulation.impact.totalEffectiveChanges,
          },
        ]
      : summary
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
  const explorerTitle = (
    <div className='dependency-explorer-title'>
      <div>Dependency explorer</div>
      <div className='dependency-explorer-title-meta'>
        {resolvedEnvName}
        {' · '}
        {workspaceMode === 'simulate'
          ? 'Simulation'
          : workspaceMode === 'edit'
            ? 'Editing draft'
            : 'Explore'}
      </div>
    </div>
  )
  useEffect(() => {
    if (isOpen) setModalTitle(explorerTitle)
  }, [isOpen, resolvedEnvName, workspaceMode])
  const resetSimulationState = simulation.resetAll
  useEffect(() => {
    if (!isOpen) {
      setRelationshipFocusId(null)
      relationshipFocusRestore.current = null
      resetSimulationState()
      setWorkspaceMode('explore')
    }
  }, [isOpen, resetSimulationState])
  useEffect(() => {
    resetSimulationState()
    setWorkspaceMode('explore')
  }, [environmentId, resetSimulationState])
  const emptyMessage = dependencyExplorerEmptyMessage(
    draft.edges.length,
    filteredEdges.length,
  )
  const showGraph =
    relationshipFocusId !== null ||
    !!filteredEdges.length ||
    !!extraIds.length
  const focusCenterName =
    relationshipFocusId !== null
      ? draft.nameOf(relationshipFocusId) ??
        states.get(relationshipFocusId)?.name ??
        'Feature'
      : ''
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
          onChangePrerequisite={
            draft.isEditing
              ? (client) => {
                  const { featureId } = parseEdgeKey(shownEdge)
                  setCanvasMenu(null)
                  setConnectPick({ ...client, fromId: featureId, reconnectKey: shownEdge })
                }
              : undefined
          }
        />
      )}
      {selectedState && (
        <SelectedFeaturePanel
          key={selectedState.id}
          environmentId={environmentId}
          feature={selectedState}
          edges={
            workspaceMode === 'simulate' ? liveGraphEdges : draft.edges
          }
          states={states}
          liveStates={liveStates}
          draft={draft}
          simulationMode={workspaceMode === 'simulate'}
          simulationOverrides={simulation.overrides}
          onClear={clearSelection}
          onOpenFeature={openFeatureEditor}
          onSelectFeature={selectFeature}
          onEnterRelationshipFocus={() =>
            enterRelationshipFocus(selectedState.id)
          }
          onEnterSimulationForFeature={enterSimulationForFeature}
          onToggleSimulatedConfigured={toggleSimulatedConfigured}
          onResetSimulatedFeature={simulation.resetFeature}
          simulationImpact={simulation.impact}
          relationshipFocusActive={relationshipFocusId !== null}
        />
      )}
      {inThreePanes && !shownEdge && !selectedState && workspaceMode === 'simulate' && (
        <SimulationSummaryPanel
          impact={simulation.impact}
          onFocusAffected={() => {
            simulation.setAffectedView(true)
            setFitContentRequest((value) => value + 1)
          }}
          onReset={() => simulation.resetAll()}
          onSelectFeature={selectFeature}
        />
      )}
      {inThreePanes && !shownEdge && !selectedState && workspaceMode !== 'simulate' && (
        <DependencyHealthPanel
          features={draft.states}
          edges={draftRelationships}
          onSelectFeature={selectFeature}
        />
      )}
    </>
  )

  return (
    <ModalDefault
      title={explorerTitle}
      isOpen={isOpen}
      toggle={close}
      onDismiss={() => {}}
      className={`side-modal dependency-explorer-modal ${
        isExpanded ? 'dependency-explorer-modal--expanded' : ''
      } ${workspaceMode === 'simulate' ? 'dependency-explorer-modal--simulate' : ''}`}
      headerExtra={
        <>
          <ExplorerModeSwitch
            mode={workspaceMode}
            canEdit={canEdit && !isLoading && !isError}
            onChange={applyWorkspaceMode}
          />
          <IconButton
            aria-label={isExpanded ? 'Exit full screen' : 'Full screen'}
            title={isExpanded ? 'Exit full screen' : 'Full screen'}
            variant='ghost'
            size='medium'
            onClick={() => setIsExpanded((value) => !value)}
            aria-pressed={isExpanded}
          >
            {isExpanded ? (
              <RestoreIcon width={18} height={18} />
            ) : (
              <MaximizeIcon width={18} height={18} />
            )}
          </IconButton>
        </>
      }
    >
      <DirtyFormModal />
      {!!cards.length && (
        <div
          className='dependency-explorer-stats'
          role='group'
          aria-label='Dependency statistics'
        >
          {cards.map((card) => (
            <div
              key={card.label}
              className={`dependency-explorer-stat ${
                card.label === 'Blocked'
                  ? 'dependency-explorer-stat-blocked'
                  : ''
              }`}
              title={card.help}
            >
              <span className='dependency-explorer-stat-label'>
                {card.label}
              </span>
              <span className='dependency-explorer-stat-value'>
                {card.value}
                {draft.isEditing && card.label !== 'Features' ? '*' : ''}
              </span>
            </div>
          ))}
        </div>
      )}
      {workspaceMode === 'simulate' && (
        <div className='dependency-explorer-simulation-bar' role='status'>
          <span className='dependency-explorer-simulation-bar-text'>
            Simulation only — live feature flags and dependencies are unchanged.
          </span>
          <div className='dependency-explorer-simulation-bar-actions'>
            {simulation.isActive && (
              <Button
                theme='outline'
                size='small'
                onClick={() => {
                  simulation.setAffectedView(!simulation.affectedView)
                  setFitContentRequest((value) => value + 1)
                }}
              >
                {simulation.affectedView
                  ? 'All connected'
                  : 'Affected features only'}
              </Button>
            )}
            <Button
              theme='text'
              size='small'
              onClick={() => simulation.resetAll()}
              disabled={!simulation.isActive}
            >
              Reset simulation
            </Button>
          </div>
        </div>
      )}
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
          <div className='dependency-explorer-toolbar'>
            <div className='dependency-explorer-search'>
              <Input
                search
                size='small'
                value={filterText}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setFilterText(e.target.value)
                }
                placeholder={
                  view === 'table'
                    ? 'Search dependencies…'
                    : 'Search features…'
                }
                aria-label={
                  view === 'table' ? 'Search dependencies' : 'Search features'
                }
              />
            </div>
            <select
              className='form-select form-select-sm'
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
            <div
              className='dependency-explorer-view-toggle'
              role='group'
              aria-label='Explorer view'
            >
              <Button
                type='button'
                theme={view === 'graph' ? 'primary' : 'outline'}
                size='small'
                className={view === 'graph' ? '' : 'text-muted'}
                onClick={() => setView('graph')}
              >
                Graph
              </Button>
              <Button
                type='button'
                theme={view === 'table' ? 'primary' : 'outline'}
                size='small'
                className={view === 'table' ? '' : 'text-muted'}
                onClick={() => {
                  if (relationshipFocusId !== null) exitRelationshipFocus()
                  setView('table')
                }}
              >
                Table
              </Button>
            </div>
          </div>

          {relationshipFocusId !== null && relationshipFocusStats && (
            <div
              className='dependency-explorer-focus-bar'
              role='status'
              aria-live='polite'
            >
              <div className='dependency-explorer-focus-bar-icon' aria-hidden>
                <FocusRelationshipsIcon width={18} height={18} />
              </div>
              <div className='dependency-explorer-focus-bar-copy'>
                <div className='dependency-explorer-focus-bar-title'>
                  Focused dependency view
                </div>
                <div className='dependency-explorer-focus-bar-meta'>
                  {focusCenterName}
                  {' · '}
                  {relationshipFocusStats.relationshipCount}{' '}
                  {relationshipFocusStats.relationshipCount === 1
                    ? 'relationship'
                    : 'relationships'}
                  {relationshipFocusStats.dependentCount > 0 && (
                    <>
                      {' · '}
                      {relationshipFocusStats.dependentCount} direct{' '}
                      {relationshipFocusStats.dependentCount === 1
                        ? 'dependent'
                        : 'dependents'}
                    </>
                  )}
                  {relationshipFocusStats.prerequisiteCount > 0 && (
                    <>
                      {' · '}
                      {relationshipFocusStats.prerequisiteCount}{' '}
                      {relationshipFocusStats.prerequisiteCount === 1
                        ? 'prerequisite'
                        : 'prerequisites'}
                    </>
                  )}
                </div>
              </div>
              <Button
                theme='outline'
                size='small'
                className='dependency-explorer-focus-bar-exit'
                onClick={exitRelationshipFocus}
              >
                Exit focus
              </Button>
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
                      {workspaceMode === 'simulate' ? (
                        <SimulationPalette
                          liveFeatures={liveGraphFeatures}
                          simulatedFeatures={simulation.simulatedStates}
                          connectedIds={connectedIds}
                          overrides={simulation.overrides}
                          search={filterText}
                          onCollapse={() => setPaletteOpen(false)}
                          onSelect={selectFeature}
                          onResetFeature={simulation.resetFeature}
                          onToggleConfigured={toggleSimulatedConfigured}
                        />
                      ) : (
                        <FeaturePalette
                          features={draft.states}
                          search={filterText}
                          connectedIds={connectedIds}
                          onCanvasIds={onCanvasIds}
                          canCreate={canCreate && workspaceMode === 'explore'}
                          onCreateFeature={() => requestCreateFeature()}
                          onCollapse={() => setPaletteOpen(false)}
                          onAdd={(featureId) => addToCanvas(featureId)}
                          onRemove={removeFromCanvas}
                          onSelect={(featureId) => {
                            if (!connectedIds.has(featureId)) addToCanvas(featureId)
                            selectFeature(featureId)
                          }}
                        />
                      )}
                    </div>
                  ) : (
                    <Button
                      theme='outline'
                      size='xSmall'
                      className='dependency-explorer-rail'
                      onClick={() => setPaletteOpen(true)}
                      aria-label='Show feature list'
                    >
                      <LeftPanelIcon width={16} height={16} />
                    </Button>
                  )}
                  <div className='dependency-explorer-workspace-canvas'>
                    {showGraph ? (
                      <EnvironmentDependencyGraphSvg
                        edges={graphEdges}
                        features={displayFeatures}
                        selectedFeatureId={selectedFeatureId}
                        onSelectFeature={selectFeature}
                        selectedEdgeKey={shownEdge}
                        onSelectEdge={selectEdge}
                        edgeStatus={
                          workspaceMode === 'edit' && draft.isEditing
                            ? draft.edgeStatus
                            : undefined
                        }
                        extraFeatureIds={graphExtraIds}
                        positions={positions}
                        onMoveNode={(key, at) =>
                          setPositions((current) => ({ ...current, [key]: at }))
                        }
                        onResetLayout={() => setPositions({})}
                        connect={connect}
                        onDropFeature={
                          workspaceMode === 'explore' ? addToCanvas : undefined
                        }
                        onCanvasContextMenu={(client) => {
                          setConnectPick(null)
                          setCanvasMenu(client)
                        }}
                        evaluationNote={
                          workspaceMode === 'simulate'
                            ? 'Simulated environment-level evaluation'
                            : 'Environment-level evaluation'
                        }
                        focusFeatureRequest={focusFeatureRequest}
                        relationshipFocusMode={
                          relationshipFocusId !== null ||
                          (workspaceMode === 'simulate' && simulation.affectedView)
                        }
                        fitContentRequest={fitContentRequest}
                        onRegisterViewport={(api) => {
                          graphViewportApi.current = api
                        }}
                        onClearSelection={clearSelection}
                        simulationMode={workspaceMode === 'simulate'}
                        simulationModifiedIds={simulationModifiedIds}
                        simulationNodeCaptions={simulationNodeCaptions}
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
                      <div className='dependency-explorer-sidebar-header'>
                        <h6 className='mb-0'>
                          {shownEdge
                            ? 'Relationship details'
                            : selectedState
                              ? featureDetailsTitle
                              : 'Dependency health'}
                        </h6>
                        <Button
                          theme='text'
                          size='xSmall'
                          onClick={() => setDetailsOpen(false)}
                          aria-label='Collapse details'
                          title='Collapse details'
                        >
                          <RightPanelIcon width={16} height={16} />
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
                      <RightPanelIcon width={16} height={16} />
                    </Button>
                  )}
                </div>
              ) : workspaceMode === 'simulate' ? (
                <SimulationDependencyTable
                  liveFeatures={liveGraphFeatures}
                  edges={liveGraphEdges}
                  impact={simulation.impact}
                  onSelectFeature={selectFeature}
                  onViewInGraph={viewFeatureInGraph}
                />
              ) : !filteredEdges.length ? (
                <div className='text-muted py-4 text-center'>
                  {emptyMessage}
                </div>
              ) : (
                <DependencyExplorerTable
                  rows={tableRows}
                  totalEnvironmentFeatures={draft.states.length}
                  relationshipCount={filteredEdges.length}
                  onSelectFeature={viewFeatureInGraph}
                  onViewInGraph={viewFeatureInGraph}
                  onOpenFeature={openFeatureEditor}
                  onExploreImpact={enterSimulationForFeature}
                  edgeStatus={draft.isEditing ? draft.edgeStatus : undefined}
                  onRemoveEdge={draft.isEditing ? draft.removeEdge : undefined}
                  onRestoreEdge={
                    draft.isEditing ? draft.restoreEdge : undefined
                  }
                  isEditing={draft.isEditing}
                  draftFeatures={draft.states}
                  canConnect={draft.canConnect}
                  onAddPrerequisite={(featureId, prerequisiteId) =>
                    draft.addEdge(featureId, prerequisiteId)
                  }
                />
              )}

            </>
          )}
        </div>
      )}

      {connectPick && (
        <ConnectTargetPicker
          features={draft.states}
          canConnect={(featureId) =>
            connectPick.reconnectKey
              ? draft.canReconnect(connectPick.reconnectKey, featureId)
              : draft.canConnect(connectPick.fromId, featureId)
          }
          canCreate={canCreate && workspaceMode !== 'simulate'}
          clientX={connectPick.clientX}
          clientY={connectPick.clientY}
          onCancel={() => setConnectPick(null)}
          onCreateFeature={() =>
            requestCreateFeature({
              fromId: connectPick.fromId,
              reconnectKey: connectPick.reconnectKey,
            })
          }
          onPickExisting={(featureId) => {
            if (connectPick.reconnectKey) {
              reconnect(connectPick.reconnectKey, featureId)
            } else {
              draft.addEdge(connectPick.fromId, featureId)
            }
            setConnectPick(null)
          }}
        />
      )}
      {canvasMenu && workspaceMode !== 'simulate' && (
        <div
          className='dependency-explorer-context-menu border rounded bg-body shadow-sm p-2'
          style={{ left: canvasMenu.x, top: canvasMenu.y }}
          role='menu'
        >
          <Button
            theme='text'
            size='small'
            className='w-100 text-start'
            disabled={!canCreate}
            onClick={() => requestCreateFeature()}
          >
            Create feature
          </Button>
          <Button
            theme='text'
            size='small'
            className='w-100 text-start'
            onClick={() => setCanvasMenu(null)}
          >
            Cancel
          </Button>
        </div>
      )}

      {workspaceMode === 'edit' && draft.isEditing && !isReviewing && (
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
