import { type ReactNode, useEffect, useRef } from 'react'
import { edgeToEdgeClasses, usePageWidth } from '@/hooks/usePageWidth'
import { cn } from '@/lib/utils'

/** The bar at the bottom of the card of the choice with its alert region above the buttons. It sticks to the bottom of the window on a card of at least 14rem, and the scroll padding follows its height, so it never covers the focused control. It runs from edge to edge where its `Section` does. A `detached` bar stands after the card it ends instead of inside it, in a flex column with a gap of 1rem that it cancels, and brings the side and bottom edges of a card. */
export function ActionBar({ alert, detached = false, children }: { alert: ReactNode; detached?: boolean; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null)
  const classes = edgeToEdgeClasses[usePageWidth()]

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
    <div
      ref={bar}
      className={cn(
        'bottom-0 z-10 flex flex-col gap-3 rounded-b-xl border-t border-border bg-card px-5 py-3 @min-[14rem]/page:sticky',
        detached ? ['-mt-4 border-x border-b', classes.detachedActionBar] : ['-mx-5 -mb-5', classes.actionBar],
      )}
    >
      <div role="alert" className="empty:hidden">
        {alert}
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  )
}
