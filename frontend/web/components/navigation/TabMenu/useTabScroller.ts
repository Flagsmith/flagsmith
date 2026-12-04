import { RefObject, useEffect } from 'react'

// Scrolls the active tab to the middle of a horizontally scrolling tab row
export const useTabScroller = (
  ref: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  activeIndex: number,
) => {
  useEffect(() => {
    const el = ref.current
    const tab = el?.children.item(activeIndex)
    if (!enabled || !el || !(tab instanceof HTMLElement)) return
    const reduceMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches
    // Next frame, so the new tab's content has rendered and can't cut it short
    const frame = requestAnimationFrame(() =>
      el.scrollTo({
        behavior: reduceMotion ? 'auto' : 'smooth',
        left: tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2,
      }),
    )
    return () => cancelAnimationFrame(frame)
  }, [enabled, activeIndex, ref])
}
