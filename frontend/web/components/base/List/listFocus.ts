import { KeyboardEvent } from 'react'

type Move = (index: number, count: number) => number

const MOVES: Partial<Record<string, Move>> = {
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowUp: (index, count) => (index <= 0 ? count - 1 : index - 1),
  End: (_, count) => count - 1,
  Home: () => 0,
}

export const nextListIndex = (
  key: string,
  index: number,
  count: number,
): number | null => (count ? MOVES[key]?.(index, count) ?? null : null)

const rowsOf = (list: HTMLElement) =>
  Array.from(
    list.querySelectorAll<HTMLElement>('[role^="menuitem"], [role="option"]'),
  )

const isChosen = (row: HTMLElement) =>
  row.getAttribute('aria-checked') === 'true' ||
  row.getAttribute('aria-selected') === 'true'

// The Tab stop: the focused row, else the chosen one, else the first
export const tabStopIndex = (focused: number, chosen: number) =>
  focused >= 0 ? focused : Math.max(chosen, 0)

export const setTabStop = (list: HTMLElement | null) => {
  if (!list) return
  const rows = rowsOf(list)
  const stop = tabStopIndex(
    rows.findIndex((row) => row === document.activeElement),
    rows.findIndex(isChosen),
  )
  rows.forEach((row, i) => (row.tabIndex = i === stop ? 0 : -1))
}

export const moveFocus = (e: KeyboardEvent<HTMLElement>) => {
  const rows = rowsOf(e.currentTarget)
  const index = rows.findIndex((row) => row === document.activeElement)
  const next = nextListIndex(e.key, index, rows.length)
  if (next === null) return
  e.preventDefault()
  rows.forEach((row, i) => (row.tabIndex = i === next ? 0 : -1))
  rows[next].focus()
}
