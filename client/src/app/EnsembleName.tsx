import { useShownName } from '@/hooks/useShownName'
import { cn } from '@/lib/utils'

export function EnsembleName({ className }: { className?: string }) {
  const name = useShownName()
  return (
    <span className={cn('min-h-lh min-w-0 font-heading text-lg leading-tight font-(--font-weight-title) wrap-anywhere', name?.ofProduct && 'min-w-min lowercase wrap-normal', className)}>
      {name?.text}
    </span>
  )
}
