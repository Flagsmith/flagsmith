import { createContext, useCallback, useContext, useState } from 'react'

// The rows of one List: each row adds itself when it mounts
export type ListRows = Set<HTMLElement>

// The rows of the nearest List
export const ListRowsContext = createContext<ListRows | null>(null)

// The rows of the List inside a ListScope, shared with the scope
export const ListScopeContext = createContext<ListRows | null>(null)

export const useNewListRows = (): ListRows =>
  useState(() => new Set<HTMLElement>())[0]

// Rows mount in any order, so sort them as they appear on the page
export const orderedRows = (rows: ListRows): HTMLElement[] =>
  Array.from(rows).sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )

// The ref for a row, whatever element or role it is
export const useListRow = () => {
  const rows = useContext(ListRowsContext)
  return useCallback(
    (node: HTMLElement | null) => {
      if (!node || !rows) return
      rows.add(node)
      return () => {
        rows.delete(node)
      }
    },
    [rows],
  )
}
