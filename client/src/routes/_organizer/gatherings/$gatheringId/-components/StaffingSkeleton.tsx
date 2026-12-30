import { Section } from '@/components/Section'
import { SkeletonLine } from '@/components/SkeletonLine'
import { SkeletonWords } from '@/components/SkeletonWords'
import { Skeleton } from '@/components/ui/skeleton'
import { useWidthInRem } from '@/hooks/useWidthInRem'
import { useTranslate } from '@/l10n/translate'
import { columnsWidth } from '@/lib/columnsWidth'
import { cn } from '@/lib/utils'
import { opensUnfolded, useStaffing } from './staffingStorage'

export function StaffingSkeleton({ sections }: { sections: number }) {
  const translate = useTranslate()
  const [measure, width] = useWidthInRem()
  const chosen = useStaffing((state) => state.open)
  const isWide = width >= columnsWidth
  const open = isWide || opensUnfolded(chosen, sections)
  return (
    <Section ref={measure} data-part="staffing">
      {isWide ? <SkeletonLine className="font-heading text-lg leading-tight" bar="w-28" /> : <Skeleton className="h-11.5 w-32 rounded-lg" />}
      {open && (
        <>
          <SkeletonWords className="mt-1 max-w-reading text-sm">{translate('staffing-explanation')}</SkeletonWords>
          <SkeletonLine className="mt-2 text-sm" bar="w-80" />
          <div className="mt-2 flex flex-col gap-1.5">
            {Array.from({ length: sections }, (_, index) => (
              <div
                key={index}
                data-part="staffing-row"
                className={
                  isWide
                    ? 'grid grid-cols-[var(--container-staffing-name)_var(--container-presence)_1fr] items-center gap-4'
                    : 'flex flex-wrap items-center'
                }
              >
                <SkeletonLine className="min-h-11 basis-full pl-4" bar="w-16" />
                <SkeletonLine className="h-8 basis-full text-sm" bar="w-72" />
                <div className="flex basis-full">
                  <Skeleton className={cn('rounded-xs', isWide ? 'h-3 w-20' : 'h-2.5 w-16')} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </Section>
  )
}
