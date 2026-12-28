import { type ReactNode, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

/** The bar at the bottom of the card of the choice with its alert region above the buttons. It sticks to the bottom of the window on a card of at least 14rem in a window of at least `--bar-window`, and the scroll padding follows its height, so it never covers the focused control. In a lower window it stays at the end of the card. It runs from edge to edge where its `Section` does, or for a `detached` bar where the card it ends does. A `detached` bar stands after the element that holds the `Section` `endedByBar` it ends, never inside that card or the group around it, so that it shows right below the card. Its parent puts no gap before it, nothing stands between that card and the bar, and the bar brings the side and bottom edges of that card. */
export function ActionBar({ alert, detached = false, children }: { alert: ReactNode; detached?: boolean; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = bar.current
    if (!element) return undefined
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      root.style.scrollPaddingBottom = `clamp(0px, var(--bar-room), ${element.offsetHeight}px)`
    })
    observer.observe(element, { box: 'border-box' })
    return () => {
      observer.disconnect()
      root.style.scrollPaddingBottom = ''
    }
  }, [])

  return (
    <div
      ref={bar}
      data-slot="action-bar"
      className={cn(
        'bottom-[min(0px,var(--bar-room))] z-10 flex flex-col gap-3 rounded-b-xl border-t border-border bg-card px-5 py-3 @min-[14rem]/page:sticky @min-[14rem]/page:pb-[max(0.75rem,min(var(--safe-bottom),var(--bar-room)))] edge-to-edge:-mx-4 edge-to-edge:rounded-none edge-to-edge:px-4',
        detached ? 'border-x border-b edge-to-edge:border-x-0' : '-mx-5 -mb-5 edge-to-edge:-mb-4',
      )}
    >
      <div role="alert" className="empty:hidden">
        {alert}
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  )
}
