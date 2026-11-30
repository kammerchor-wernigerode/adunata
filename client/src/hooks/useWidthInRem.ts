import { useEffect, useState } from 'react'

/** A ref callback and the width of its element in rem, or 0 until the browser has measured it. */
export function useWidthInRem(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    // ponytail: measures on resize only, so a change of the root font size that leaves the width in pixels alone shows after the next resize
    const observer = new ResizeObserver(([entry]) => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
      if (entry) setWidth(entry.target.getBoundingClientRect().width / rem)
    })
    if (element) observer.observe(element)
    return () => observer.disconnect()
  }, [element])
  return [setElement, width]
}
