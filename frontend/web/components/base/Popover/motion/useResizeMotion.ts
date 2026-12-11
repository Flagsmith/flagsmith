import { useCallback } from 'react'
import { prefersReducedMotion } from './prefersReducedMotion'

// Timing from the motion tokens. Overflow is hidden while it runs, or a
// scrollbar shows mid animation
const easeHeight = (node: HTMLElement, from: number, to: number) => {
  const styles = getComputedStyle(node)
  return node.animate(
    [
      { height: `${from}px`, overflow: 'hidden' },
      { height: `${to}px`, overflow: 'hidden' },
    ],
    {
      duration: parseFloat(styles.getPropertyValue('--duration-normal')),
      easing: styles.getPropertyValue('--easing-standard'),
    },
  )
}

// The ref for a panel: when its content changes size, it eases to the new
// height rather than jumping
export const useResizeMotion = () =>
  useCallback((node: HTMLElement | null) => {
    if (!node) return
    let height = node.offsetHeight
    let animation: Animation | undefined

    const observer = new ResizeObserver(() => {
      // Its own animation resizes it too
      if (animation?.playState === 'running') return
      const next = node.offsetHeight
      if (next !== height && !prefersReducedMotion()) {
        animation = easeHeight(node, height, next)
      }
      height = next
    })

    observer.observe(node)
    return () => {
      observer.disconnect()
      animation?.cancel()
    }
  }, [])
