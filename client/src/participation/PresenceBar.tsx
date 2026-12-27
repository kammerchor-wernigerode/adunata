import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

type PresenceBarProps = { days: number; from: number; to: number; tentative: boolean; label: string; className?: string }

/** A period of presence on a line divided into the days of the gathering. `from` and `to` are shares of the whole gathering between 0 and 1. A firm period is filled with the primary colour and a tentative one hatched. A screen reader reads the bar as one image named with the period. */
export function PresenceBar({ days, from, to, tentative, label, className }: PresenceBarProps) {
  return (
    <span
      role="img"
      aria-label={label}
      className={cn('presence-width presence-bar block', className)}
      style={{ '--days': days } as CSSProperties}
    >
      <span
        data-slot="presence"
        data-tentative={tentative ? '' : undefined}
        className="presence-fill"
        style={{ '--from': from, '--to': to } as CSSProperties}
      />
    </span>
  )
}
