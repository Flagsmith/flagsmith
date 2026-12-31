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

// Only one row is reachable with Tab
const makeTabStop = (rows: HTMLElement[], index: number) =>
  rows.forEach((row, i) => (row.tabIndex = i === index ? 0 : -1))

export const setTabStop = (list: HTMLElement | null) => {
  if (!list) return
  const rows = rowsOf(list)
  const stop = tabStopIndex(
    rows.findIndex((row) => row === document.activeElement),
    rows.findIndex(isChosen),
  )
  makeTabStop(rows, stop)
}

const focusRow = (rows: HTMLElement[], index: number) => {
  makeTabStop(rows, index)
  rows[index].focus()
}

export const moveFocus = (e: KeyboardEvent<HTMLElement>) => {
  const rows = rowsOf(e.currentTarget)
  const index = rows.findIndex((row) => row === document.activeElement)
  const next = nextListIndex(e.key, index, rows.length)
  if (next === null) return
  e.preventDefault()
  focusRow(rows, next)
}

// The row an arrow key enters from a control outside the list, such as a
// search field: Arrow Down the Tab stop, Arrow Up the last row
export const entryIndex = (
  key: string,
  tabStop: number,
  count: number,
): number | null => {
  if (!count) return null
  if (key === 'ArrowDown') return Math.max(tabStop, 0)
  if (key === 'ArrowUp') return count - 1
  return null
}

export const enterList = (
  e: KeyboardEvent<HTMLElement>,
  list: HTMLElement | null,
) => {
  const rows = list ? rowsOf(list) : []
  const index = entryIndex(
    e.key,
    rows.findIndex((row) => row.tabIndex === 0),
    rows.length,
  )
  if (index === null) return
  e.preventDefault()
  focusRow(rows, index)
}
