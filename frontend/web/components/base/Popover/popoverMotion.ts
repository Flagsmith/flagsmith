import { AnimationEvent, useCallback, useEffect, useState } from 'react'

const prefersReducedMotion = () =>
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Keeps a panel mounted while it animates out. With reduced motion nothing
// animates, so it goes at once
export const useExitAnimation = (open: boolean) => {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  const closing = mounted && !open

  useEffect(() => {
    if (closing && prefersReducedMotion()) setMounted(false)
  }, [closing])

  const onExitEnd = (e: AnimationEvent<HTMLElement>) => {
    if (closing && e.target === e.currentTarget) setMounted(false)
  }

  return { closing, mounted, onExitEnd }
}

// The ref for a panel whose content changes size: it eases to the new
// height rather than jumping. Timing comes from the motion tokens
export const useResizeMotion = () =>
  useCallback((node: HTMLElement | null) => {
    if (!node || typeof ResizeObserver === 'undefined') return
    let lastHeight: number | null = null
    let animation: Animation | null = null

    const observer = new ResizeObserver(([entry]) => {
      // Sizes reported while it animates are its own steps
      if (animation) return
      const height = entry.borderBoxSize[0].blockSize
      if (
        lastHeight !== null &&
        Math.abs(height - lastHeight) > 1 &&
        !prefersReducedMotion()
      ) {
        const styles = getComputedStyle(node)
        // Content outside the height would show a scrollbar mid animation
        node.dataset.resizing = ''
        animation = node.animate(
          [{ height: `${lastHeight}px` }, { height: `${height}px` }],
          {
            duration: parseFloat(styles.getPropertyValue('--duration-normal')),
            easing: styles.getPropertyValue('--easing-standard').trim(),
          },
        )
        animation.onfinish = animation.oncancel = () => {
          animation = null
          delete node.dataset.resizing
        }
      }
      lastHeight = height
    })

    observer.observe(node)
    return () => {
      observer.disconnect()
      animation?.cancel()
    }
  }, [])
