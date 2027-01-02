import { useLayoutEffect, useState } from 'react'

// Width of an element, kept current as it resizes. Lists use it to switch
// layout on their own width, not the viewport's, so a narrow window or an
// open sidebar gets the compact layout too. Returns a callback ref, so it
// still works when the element mounts after a loading state.
const useElementWidth = <T extends HTMLElement>() => {
  const [element, ref] = useState<T | null>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (!element) return
    setWidth(element.clientWidth)
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])
  return { ref, width }
}

export default useElementWidth
