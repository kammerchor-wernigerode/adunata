import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

const answers = ['accepted', 'tentative', 'declined']

export function AnswersSkeleton({ inCard = false }: { inCard?: boolean }) {
  return (
    <div className="@container/field-group">
      <div data-part="answers" className={cn('grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2', inCard && '@max-[19rem]/field-group:grid-cols-1')}>
        {answers.map((answer) => (
          <Skeleton key={answer} className="h-19 rounded-lg" />
        ))}
      </div>
    </div>
  )
}
