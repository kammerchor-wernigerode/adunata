import type { ReactNode } from 'react'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

type RunningTextSwapProps = { id?: string; saysText: boolean; runningText: string; children: ReactNode }

export function RunningTextSwap({ id, saysText, runningText, children }: RunningTextSwapProps) {
  const translate = useTranslate()
  return (
    <span className="inline-grid items-center *:col-start-1 *:row-start-1">
      <span id={id} aria-hidden={saysText || undefined} className={cn(saysText && 'opacity-0')}>
        {children}
      </span>
      <span aria-hidden={!saysText || undefined} className={cn(!saysText && 'opacity-0')}>
        {translate(runningText)}
      </span>
    </span>
  )
}
