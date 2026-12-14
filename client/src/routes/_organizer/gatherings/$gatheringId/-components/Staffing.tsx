import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import { useId, useState } from 'react'
import type { InvitationStatus, OverviewRow, Section as SectionData } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useWidthInRem } from '@/hooks/useWidthInRem'
import { useTranslate } from '@/l10n/translate'
import { inSection, statuses, type Criteria, type SectionFilter } from './rows'
import { StaffingBoxes } from './StaffingBoxes'
import { sentenceParts, staffingOf, type Staffing as StaffingCounts } from './staffingCounts'
import { readStaffingOpen, storeStaffingOpen } from './staffingStorage'

/** The width in rem from which the block stands open in three columns. */
const wide = 48

/** The number of sections up to which a narrow block opens unfolded without a remembered choice. */
const unfoldedUpTo = 6

type StaffingProps = {
  rows: OverviewRow[]
  sections: SectionData[]
  criteria: Criteria
  onFilter: (criteria: Criteria) => void
}

/** One row per section and one for members without a section, each with a box per invited member in groups of five and a sentence with the counts. The name and the pending part filter the list. In a narrow container the block folds and remembers the choice on the device. */
export function Staffing({ rows, sections, criteria, onFilter }: StaffingProps) {
  const translate = useTranslate()
  const id = useId()
  const [measure, width] = useWidthInRem()
  const [chosen, setChosen] = useState(readStaffingOpen)
  const isWide = width >= wide
  const open = isWide || (chosen ?? sections.length <= unfoldedUpTo)
  const groups: { key: SectionFilter; name: string }[] = [
    ...sections.map((section) => ({ key: `${section.id}` as const, name: section.name })),
    ...(rows.some((row) => inSection(row, 'none')) ? [{ key: 'none' as const, name: translate('overview-filter-no-section') }] : []),
  ]

  function fold(next: boolean) {
    storeStaffingOpen(next)
    setChosen(next)
  }

  function sentence(key: SectionFilter, name: string, staffing: StaffingCounts) {
    const parts = sentenceParts(staffing)
    if (parts.length === 0) return translate('staffing-nobody')
    return parts.map((status: InvitationStatus, index) => (
      <span key={status}>
        {index > 0 && ', '}
        {status === 'accepted' ? (
          translate('staffing-accepted', { accepted: staffing.accepted, total: staffing.total })
        ) : status === 'pending' ? (
          <Button
            variant="link"
            className="h-auto min-h-8 p-0 text-sm font-normal whitespace-normal text-muted-foreground"
            aria-label={translate('staffing-filter-pending', { count: staffing.pending, section: name })}
            onClick={() => onFilter({ ...criteria, sections: [key], status: 'pending' })}
          >
            {translate('staffing-pending', { count: staffing.pending })}
          </Button>
        ) : (
          translate(`staffing-${status}`, { count: staffing[status] })
        )}
      </span>
    ))
  }

  const heading = (
    <h2 id={`${id}-heading`} className="font-heading text-lg">
      {isWide ? (
        translate('staffing-title')
      ) : (
        <CollapsibleTrigger asChild>
          <Button variant="outline" className="group h-auto min-h-11 max-w-full flex-wrap py-2 text-left font-heading text-lg font-(--font-weight-title) whitespace-normal aria-expanded:bg-card">
            {translate('staffing-title')}
            {!open && <span className="font-sans text-sm font-normal text-muted-foreground">{translate('staffing-sections', { count: sections.length })}</span>}
            <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
          </Button>
        </CollapsibleTrigger>
      )}
    </h2>
  )
  const body = (
    <>
      <p className="mt-1 text-sm text-muted-foreground">{translate('staffing-explanation')}</p>
      <p aria-hidden="true" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {statuses.map((status) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span data-slot="staffing-box" data-status={status} />
            {translate(`staffing-key-${status}`)}
          </span>
        ))}
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {groups.map(({ key, name }) => {
          const staffing = staffingOf(rows, key)
          const pressed = criteria.sections.includes(key)
          return (
            <li
              key={key}
              className="flex flex-wrap items-baseline justify-between gap-x-3 @[48rem]/staffing:grid @[48rem]/staffing:grid-cols-[var(--container-staffing-name)_var(--container-presence)_1fr] @[48rem]/staffing:items-center @[48rem]/staffing:gap-4"
            >
              <Button
                variant="link"
                aria-pressed={pressed}
                aria-label={translate('staffing-filter', { section: name })}
                className="min-h-8 shrink justify-start text-left whitespace-normal hyphens-none"
                onClick={() =>
                  onFilter({ ...criteria, sections: pressed ? criteria.sections.filter((section) => section !== key) : [...criteria.sections, key] })
                }
              >
                {pressed && <CheckIcon aria-hidden="true" strokeWidth={3} />}
                {name}
              </Button>
              <span className="text-right text-sm text-muted-foreground @[48rem]/staffing:text-left">{sentence(key, name, staffing)}</span>
              {staffing.total > 0 && <StaffingBoxes staffing={staffing} />}
            </li>
          )
        })}
      </ul>
    </>
  )

  return (
    <Section aria-labelledby={`${id}-heading`}>
      <div ref={measure} data-slot="staffing" className="@container/staffing">
        <Collapsible open={open} onOpenChange={fold}>
          {heading}
          <CollapsibleContent>{body}</CollapsibleContent>
        </Collapsible>
      </div>
    </Section>
  )
}
