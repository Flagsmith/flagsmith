import { createContext, useCallback, useContext, useState } from 'react'

// The rows of one List: each row adds itself when it mounts
export type ListRows = Set<HTMLElement>

export const ListRowsContext = createContext<ListRows | null>(null)

// For a control outside the list, such as a search field, that moves focus
// into it: pass the same rows to the List
export const useListRows = (): ListRows =>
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
