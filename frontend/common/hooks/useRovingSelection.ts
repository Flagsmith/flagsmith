import { KeyboardEvent, useRef } from 'react'
import { RovingOrientation, getRovingIndex } from 'common/utils/rovingIndex'

export type UseRovingSelectionOptions<T extends string> = {
  ids: T[]
  selectedId: T | null
  onSelect: (id: T) => void
  orientation?: RovingOrientation
  // Arrow keys select as they move (radios, SDK lists). Off, they only move
  // focus and Enter or Space selects.
  selectionFollowsFocus?: boolean
}

// Narrow shapes, so any element's key event and ref fit.
type RovingKeyEvent = Pick<KeyboardEvent, 'key' | 'preventDefault'>
type Focusable = Pick<HTMLElement, 'focus'>

export type RovingItemProps = {
  tabIndex: number
  onKeyDown: (e: RovingKeyEvent) => void
  ref: (el: Focusable | null) => void
}

// The one item in the tab order: the selected one, or the first while the
// selection is empty or not among `ids`.
export const getRovingTabStop = <T extends string>(
  ids: T[],
  selectedId: T | null,
): T | undefined =>
  selectedId !== null && ids.includes(selectedId) ? selectedId : ids[0]

// The item an arrow, Home or End key moves to from `id`. Null when the key
// does not move, or `id` is not in the group.
export const getRovingTarget = <T extends string>(
  ids: T[],
  id: T,
  key: string,
  orientation: RovingOrientation = 'both',
): T | null => {
  const index = ids.indexOf(id)
  if (index === -1) return null
  const next = getRovingIndex(key, index, ids.length, orientation)
  return next === null ? null : ids[next]
}

// Roving tabindex for a single select group (radiogroup, listbox, tablist).
// Spread `getItemProps(id)` on each item; the caller still supplies the role
// and the checked or selected state.
export const useRovingSelection = <T extends string>({
  ids,
  onSelect,
  orientation = 'both',
  selectedId,
  selectionFollowsFocus = true,
}: UseRovingSelectionOptions<T>) => {
  const refs = useRef(new Map<T, Focusable>())
  const tabStop = getRovingTabStop(ids, selectedId)

  const getItemProps = (id: T): RovingItemProps => ({
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onSelect(id)
        return
      }
      const target = getRovingTarget(ids, id, e.key, orientation)
      if (target === null) return
      e.preventDefault()
      if (selectionFollowsFocus) onSelect(target)
      refs.current.get(target)?.focus()
    },
    ref: (el) => {
      if (el) {
        refs.current.set(id, el)
      } else {
        refs.current.delete(id)
      }
    },
    tabIndex: id === tabStop ? 0 : -1,
  })

  return { getItemProps }
}
