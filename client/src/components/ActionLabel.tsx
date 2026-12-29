import type { ReactNode } from 'react'
import { Spinner } from '@/components/ui/spinner'
import type { ActionSign } from '@/hooks/useActionSign'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

type ActionLabelProps = { sign: ActionSign; runningText: string; icon?: ReactNode; children: ReactNode }

export function ActionLabel({ sign: { spins, saysText }, runningText, icon, children }: ActionLabelProps) {
  const translate = useTranslate()
  return (
    <span className="inline-grid grid-cols-[minmax(0,auto)] items-center justify-items-center *:col-start-1 *:row-start-1">
      <span aria-hidden={saysText || undefined} className={cn('inline-flex items-center gap-2', (saysText || (spins && !icon)) && 'opacity-0')}>
        {icon && (spins ? <Spinner /> : icon)}
        {children}
      </span>
      <span aria-hidden={!saysText || undefined} className={cn(!saysText && 'opacity-0')}>
        {translate(runningText)}
      </span>
      {spins && !icon && <Spinner className="size-5" />}
    </span>
  )
}
