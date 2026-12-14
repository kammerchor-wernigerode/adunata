import { vi } from 'vitest'

/** Makes every measured container 1280 px wide at a root font size of 16 px. */
export function wideContainers() {
  document.documentElement.style.fontSize = '16px'
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly callback: ResizeObserverCallback
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
      }
      observe(target: Element) {
        target.getBoundingClientRect = () => ({ width: 1280 }) as DOMRect
        this.callback([{ target } as ResizeObserverEntry], this)
      }
      unobserve() {}
      disconnect() {}
    },
  )
}
