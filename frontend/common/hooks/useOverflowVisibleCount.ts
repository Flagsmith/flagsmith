// hooks/useVisibleCount.ts
import { useState, useLayoutEffect, useRef, RefObject } from 'react'

type UseOverflowVisibleCountOptions = {
  outerContainerRef: RefObject<HTMLDivElement | null>
  itemsContainerRef: RefObject<HTMLDivElement | null>
  itemCount: number
  extraWidth: number
  force?: boolean
}

type MeasureReason = 'content' | 'overflow'

type GetMeasureReason<T> = {
  changedNodes: T[]
  itemsContainer: T
  isOverflowing: boolean
  overflowChecked: boolean
  shownCount: number
}

// Overflow is checked once per content change: rounded widths can leave the
// row a pixel over, and with no items shown it is the menu button alone
export const getMeasureReason = <T>({
  changedNodes,
  isOverflowing,
  itemsContainer,
  overflowChecked,
  shownCount,
}: GetMeasureReason<T>): MeasureReason | undefined => {
  if (changedNodes.some((node) => node !== itemsContainer)) return 'content'
  if (isOverflowing && shownCount > 0 && !overflowChecked) return 'overflow'
}

export const useOverflowVisibleCount = ({
  extraWidth,
  force,
  itemCount,
  itemsContainerRef,
  outerContainerRef,
}: UseOverflowVisibleCountOptions) => {
  const [visibleCount, setVisibleCount] = useState(force ? 0 : itemCount)
  const [widths, setWidths] = useState<number[]>([])
  const overflowChecked = useRef(false)

  // Reset state when the items change
  useLayoutEffect(() => {
    if (force) {
      setVisibleCount(0)
      return
    }
    setWidths([])
    setVisibleCount(itemCount)
  }, [itemCount, force])

  // Measure the width of each child item
  useLayoutEffect(() => {
    if (force || widths.length > 0 || itemCount === 0) {
      return
    }

    const itemsCont = itemsContainerRef.current
    if (!itemsCont) return

    const childEls = Array.from(itemsCont.children) as HTMLElement[]
    const newWidths = childEls.map((el) => el.offsetWidth)
    setWidths(newWidths)
  }, [itemCount, force, widths.length, itemsContainerRef])

  // Measure again when an item's content changes or a shown item no longer fits.
  // Not a ResizeObserver: items stretch with the row, so it would loop.
  useLayoutEffect(() => {
    const itemsCont = itemsContainerRef.current
    if (force || !itemsCont) return

    const observer = new MutationObserver((records) => {
      const outerCont = outerContainerRef.current
      const isOverflowing =
        !!outerCont && outerCont.scrollWidth > outerCont.clientWidth
      const reason = getMeasureReason({
        changedNodes: records.map((record) => record.target),
        isOverflowing,
        itemsContainer: itemsCont,
        overflowChecked: overflowChecked.current,
        shownCount: itemsCont.childElementCount,
      })
      if (reason) {
        overflowChecked.current = reason === 'overflow'
        // Already measuring: a new empty array would not measure again
        setWidths((current) => (current.length ? [] : current))
      }
    })
    observer.observe(itemsCont, {
      characterData: true,
      childList: true,
      subtree: true,
    })
    return () => observer.disconnect()
  }, [force, itemsContainerRef, outerContainerRef])

  // Calculate visible count based
  useLayoutEffect(() => {
    if (force || widths.length === 0) {
      return
    }

    const calculate = () => {
      const outerCont = outerContainerRef.current
      const itemsCont = itemsContainerRef.current
      if (!outerCont || !itemsCont) return

      const gapPx = parseFloat(getComputedStyle(itemsCont).columnGap) || 0

      const sumWidths = (count: number) => {
        if (count === 0) return 0
        const totalWidths = widths
          .slice(0, count)
          .reduce((acc, w) => acc + w, 0)
        const totalGaps = (count > 1 ? count - 1 : 0) * gapPx
        return totalWidths + totalGaps
      }

      // clientWidth includes the container's horizontal padding, which the items
      // can't actually occupy. Subtract it so padded navbars don't over-estimate
      // the available width and let items clip off-screen.
      const outerStyle = getComputedStyle(outerCont)
      const outerGapPx = parseFloat(outerStyle.columnGap) || 0
      const containerWidth =
        outerCont.clientWidth -
        (parseFloat(outerStyle.paddingLeft) || 0) -
        (parseFloat(outerStyle.paddingRight) || 0)
      // All items fit
      if (sumWidths(widths.length) <= containerWidth) {
        setVisibleCount(widths.length)
        return
      }

      // Reserve space for the overflow button and its gap
      const reserve = extraWidth + outerGapPx
      const maxWidth = containerWidth - reserve

      let count = 0
      while (count < widths.length && sumWidths(count + 1) <= maxWidth) {
        count++
      }
      setVisibleCount(count)
    }

    calculate()

    const ro = new ResizeObserver(calculate)
    if (outerContainerRef.current) {
      ro.observe(outerContainerRef.current)
    }
    return () => ro.disconnect()
  }, [
    widths,
    force,
    itemCount,
    extraWidth,
    outerContainerRef,
    itemsContainerRef,
  ])

  const isMeasuring = !force && widths.length === 0 && itemCount > 0

  return { isMeasuring, visibleCount }
}
