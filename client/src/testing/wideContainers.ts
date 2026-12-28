import { act } from '@testing-library/react'
import { onTestFinished, vi } from 'vitest'

export function measuredWidth(width: () => number) {
  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    return { width: this.dataset.slot === 'rem-sentinel' ? rem : width() } as DOMRect
  })
}

/** Makes every measured container 1280 px wide at a root font size of 16 px. Returns a function that changes the root font size and reports a resize of only the hidden element of 1rem. Undoes all of it after the test. */
export function wideContainers() {
  document.documentElement.style.fontSize = '16px'
  const measuring = measuredWidth(() => 1280)
  onTestFinished(() => {
    document.documentElement.style.fontSize = ''
    measuring.mockRestore()
    vi.unstubAllGlobals()
  })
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
        this.callback([{ target, contentRect: target.getBoundingClientRect() } as ResizeObserverEntry], this)
      }
      unobserve() {}
      disconnect() {}
    },
  )
  return (fontSize: string) => {
    document.documentElement.style.fontSize = fontSize
    act(() => {
      for (const { callback, target, observer } of observed) {
        if ((target as HTMLElement).dataset.slot === 'rem-sentinel') callback([{ target, contentRect: target.getBoundingClientRect() } as ResizeObserverEntry], observer)
      }
    })
  }
}
