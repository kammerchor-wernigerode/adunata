import { useCallback, useState } from 'react'

let sentinel: HTMLElement | undefined

function remSentinel(): HTMLElement {
  if (!sentinel?.isConnected) {
    sentinel = document.createElement('div')
    sentinel.setAttribute('aria-hidden', 'true')
    sentinel.dataset.slot = 'rem-sentinel'
    sentinel.style.cssText = 'position: fixed; visibility: hidden; width: 1rem; height: 0'
    document.body.append(sentinel)
  }
  return sentinel
}

function widthInRem(element: HTMLElement): number {
  return element.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
}

/** A ref callback and the width of its element in rem. The ref callback measures the element before the first paint, and its observer measures again whenever the element or the root font size changes. 0 until the first element is measured or for an element without width. Keeps its last value after the element detaches. */
export function useWidthInRem(): [(element: HTMLElement | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(0)
  const measure = useCallback((element: HTMLElement | null) => {
    if (!element) return undefined
    const update = () => setWidth(widthInRem(element))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    observer.observe(remSentinel())
    return () => observer.disconnect()
  }, [])
  return [measure, width]
}
