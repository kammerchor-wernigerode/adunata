import { Link } from '@tanstack/react-router'
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react'
import type { Gathering } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

const lockedText = 'aria-disabled:pointer-events-none aria-disabled:text-muted-foreground aria-disabled:no-underline forced-colors:aria-disabled:text-[GrayText]'

export function NeighbourLink({ direction, target }: { direction: 'previous' | 'next'; target: Gathering | undefined }) {
  const translate = useTranslate()
  const isPrevious = direction === 'previous'
  return (
    <Link
      to="/gatherings/$gatheringId"
      params={{ gatheringId: String(target?.id) }}
      disabled={!target}
      aria-label={target && translate(`gathering-${direction}-named`, { title: target.title })}
      className={cn('inline-flex min-h-11 max-w-full min-w-0 items-center gap-1.5 text-sm', lockedText, isPrevious ? 'justify-self-start' : 'justify-self-end text-end')}
    >
      {isPrevious && <ArrowLeftIcon className="size-4 shrink-0" />}
      <span className={target ? 'truncate' : 'min-w-0 wrap-anywhere hyphens-auto'}>{target ? target.title : translate(`gathering-${direction}`)}</span>
      {!isPrevious && <ArrowRightIcon className="size-4 shrink-0" />}
    </Link>
  )
}
