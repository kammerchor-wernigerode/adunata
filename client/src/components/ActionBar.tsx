import { type ReactNode, useEffect, useRef } from 'react'
import { edgeToEdgeClasses, usePageWidth } from '@/hooks/usePageWidth'
import { cn } from '@/lib/utils'

/** The bar at the bottom of the card of the choice with its alert region above the buttons. It sticks to the bottom of the window on a card of at least 14rem, and the scroll padding follows its height, so it never covers the focused control. It runs from edge to edge where its `Section` does. */
export function ActionBar({ alert, children }: { alert: ReactNode; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null)
  const width = usePageWidth()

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
      className={cn('bottom-0 z-10 -mx-5 -mb-5 flex flex-col gap-3 rounded-b-xl border-t border-border bg-card px-5 py-3 @min-[14rem]/page:sticky', edgeToEdgeClasses[width].actionBar)}
    >
      <div role="alert" className="empty:hidden">
        {alert}
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  )
}
