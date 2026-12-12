import { EffectiveDependencyStatus } from './dependencyExplorerUtils'
import { EdgeChangeStatus } from './dependencyDraft'

// Design tokens, so the graph follows the theme, including dark mode.
export const statusColour: Record<EffectiveDependencyStatus, string> = {
  blocked: 'var(--color-icon-warning)',
  disabled: 'var(--color-icon-secondary)',
  enabled: 'var(--color-icon-success)',
  unknown: 'var(--color-border-default)',
}
export const SELECTED = 'var(--color-border-action)'
export const MUTED_EDGE = 'var(--color-border-default)'
export const EDGE = 'var(--color-icon-secondary)'
export const ADDED_EDGE = 'var(--color-icon-action)'
export const REMOVED_EDGE = 'var(--color-icon-danger)'
export const VALID_TARGET = 'var(--color-icon-success)'
export const SIMULATION_MODIFIED = 'var(--color-icon-action)'
export const EDGE_UNSATISFIED = 'var(--color-icon-warning)'

export const edgeStroke = (status: EdgeChangeStatus, active: boolean) => {
  if (status === 'added') return ADDED_EDGE
  if (status === 'removed') return REMOVED_EDGE
  return active ? SELECTED : EDGE
}

export const edgeMarker = (status: EdgeChangeStatus, active: boolean) => {
  if (status === 'added') return 'url(#dependency-arrowhead-added)'
  if (status === 'removed') return 'url(#dependency-arrowhead-removed)'
  return active
    ? 'url(#dependency-arrowhead-active)'
    : 'url(#dependency-arrowhead)'
}

export const edgeDash = (status: EdgeChangeStatus) =>
  status === 'added' ? '6 4' : status === 'removed' ? '2 4' : undefined

// Data transfer type for dragging a feature from the palette onto the canvas.
export const FEATURE_DRAG_TYPE = 'application/x-flagsmith-feature'
