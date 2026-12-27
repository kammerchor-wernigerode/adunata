import { cn } from '@/lib/utils'

type TallyBarProps = { accepted: number; tentative: number; declined: number; total: number; className?: string }

/** The shares of accepted, tentative and declined invitations of a total, told apart by shape: filled, hatched and dashed, with a gap between them. Screen readers skip it, because text next to it carries the numbers. */
export function TallyBar({ accepted, tentative, declined, total, className }: TallyBarProps) {
  const segments = [
    ['accepted', accepted],
    ['tentative', tentative],
    ['declined', declined],
  ] as const
  return (
    <div aria-hidden="true" data-slot="tally-bar" className={cn('tally-bar', className)}>
      {segments
        .filter(([, count]) => count > 0)
        .map(([status, count]) => (
          <span key={status} data-slot="tally" data-status={status} style={{ flexBasis: `${(count / total) * 100}%` }} />
        ))}
    </div>
  )
}
