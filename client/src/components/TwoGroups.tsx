import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const pairs = {
  cards: 'two-cards:grid two-cards:grid-cols-[var(--container-reading)_minmax(var(--container-second-card-min),var(--container-second-card))] two-cards:*:flex two-cards:*:gap-4',
  insideCard:
    'two-cards:grid two-cards:grid-cols-[var(--container-reading-in-card)_minmax(0,1fr)] two-cards:*:flex two-cards:*:gap-4 two-cards:before:col-start-1 two-cards:before:row-start-1 two-cards:before:-mr-4 two-cards:before:self-stretch two-cards:before:justify-self-end two-cards:before:border-l two-cards:before:border-border',
  lists: 'two-lists:grid two-lists:grid-cols-[var(--container-columns)_var(--container-second-list)] two-lists:*:flex two-lists:*:gap-8',
}

type Props = {
  pair: keyof typeof pairs
  left: ReactNode
  right: ReactNode
  rightFirst?: boolean
}

export function TwoGroups({ pair, left, right, rightFirst = false }: Props) {
  const staysInView = pair === 'lists'
  const leftGroup = (
    <div
      key="left"
      data-group="left"
      ref={staysInView ? shareHeight : undefined}
      className={cn(
        'col-start-1 row-start-1 min-w-0 flex-col',
        staysInView && 'sticky top-[min(1rem,calc((100vh-2rem-var(--group-height,0px)+0.5px)*100000))]',
      )}
    >
      {left}
    </div>
  )
  const rightGroup = (
    <div key="right" data-group="right" data-pair={pair} className="col-start-2 row-start-1 min-w-0 flex-col wrap-anywhere">
      {right}
    </div>
  )
  return <div className={cn('contents items-start gap-8 *:contents', pairs[pair])}>{rightFirst ? [rightGroup, leftGroup] : [leftGroup, rightGroup]}</div>
}

function shareHeight(group: HTMLDivElement | null) {
  if (!group) return undefined
  const share = () => group.style.setProperty('--group-height', `${group.offsetHeight}px`)
  share()
  const keepPressedButton = ({ target }: MouseEvent) => {
    const button = target instanceof Element && target.closest('button')
    if (!button) return
    const pressedAt = button.getBoundingClientRect().top
    requestAnimationFrame(() => {
      share()
      if (button.isConnected && stickyTop(group) < 0) window.scrollBy(0, button.getBoundingClientRect().top - pressedAt)
    })
  }
  const observer = new ResizeObserver(share)
  observer.observe(group)
  group.addEventListener('click', keepPressedButton)
  return () => {
    observer.disconnect()
    group.removeEventListener('click', keepPressedButton)
  }
}

function stickyTop(group: HTMLDivElement): number {
  return parseFloat(getComputedStyle(group).top)
}
