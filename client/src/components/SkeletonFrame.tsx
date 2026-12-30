import type { ReactNode } from 'react'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

export function SkeletonFrame({ className, children }: { className?: string; children: ReactNode }) {
  const translate = useTranslate()
  return (
    <div aria-hidden="true" data-slot="skeleton-frame" className={cn('relative flex flex-col gap-4', className)}>
      {children}
      <span data-slot="skeleton-word" className="absolute top-1 right-2 hidden rounded-full border border-border bg-card px-2 text-sm whitespace-nowrap motion-reduce:block">
        {translate('loading')}
      </span>
    </div>
  )
}
