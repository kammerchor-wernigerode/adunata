import { act } from '@testing-library/react'
import { vi } from 'vitest'

export function measuredWidth(width: () => number) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    return { width: this.dataset.slot === 'rem-sentinel' ? rem : width() } as DOMRect
  })
}

/** Makes every measured container 1280 px wide at a root font size of 16 px. Returns a function that changes the root font size and reports a resize of only the hidden element of 1rem. */
export function wideContainers() {
  document.documentElement.style.fontSize = '16px'
  measuredWidth(() => 1280)
  const observed: { callback: ResizeObserverCallback; target: Element; observer: ResizeObserver }[] = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly callback: ResizeObserverCallback
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
      }
      observe(target: Element) {
        observed.push({ callback: this.callback, target, observer: this })
        this.callback([{ target } as ResizeObserverEntry], this)
      }
      unobserve() {}
      disconnect() {}
    },
  )
  return (fontSize: string) => {
    document.documentElement.style.fontSize = fontSize
    act(() => {
      for (const { callback, target, observer } of observed) {
        if ((target as HTMLElement).dataset.slot === 'rem-sentinel') callback([{ target } as ResizeObserverEntry], observer)
      }
    })
  }
}
