import { Check, QuestionMark, X, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ResponseStatus = 'pending' | 'accepted' | 'tentative' | 'declined'

const looks: Record<ResponseStatus, { icon?: LucideIcon; className: string }> = {
  accepted: { icon: Check, className: 'border-primary bg-primary text-primary-foreground' },
  tentative: { icon: QuestionMark, className: 'border-input bg-card text-foreground' },
  declined: { icon: X, className: 'border-input bg-card text-foreground' },
  pending: { className: 'border-input bg-card' },
}

/** The round sign of a status: a check mark on the primary colour for accepted, a question mark for tentative, a cross for declined and an empty circle for pending. It never stands without the word, so a screen reader skips it. */
export function StatusSign({ status, className }: { status: ResponseStatus; className?: string }) {
  const { icon: Icon, className: look } = looks[status]
  return (
    <span aria-hidden="true" className={cn('inline-grid size-5 shrink-0 place-items-center rounded-full border', look, className)}>
      {Icon && <Icon strokeWidth={3} className="size-3" />}
    </span>
  )
}
