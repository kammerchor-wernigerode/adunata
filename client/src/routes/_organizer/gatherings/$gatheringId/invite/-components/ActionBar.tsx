import { type ReactNode, useEffect, useRef } from 'react'

/** The bar at the bottom of a step with its alert region above the buttons. It sticks to the bottom of the window on a card of at least 14rem, and the scroll padding follows its height, so it never covers the focused control. */
export function ActionBar({ alert, children }: { alert: ReactNode; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = bar.current
    if (!element) return undefined
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      root.style.scrollPaddingBottom = `${element.offsetHeight}px`
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.scrollPaddingBottom = ''
    }
  }, [])

  return (
    <div ref={bar} className="bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-border bg-background px-4 py-3 @min-[14rem]/page:sticky">
      <div role="alert" className="empty:hidden">
        {alert}
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  )
}
