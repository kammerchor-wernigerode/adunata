import { useId, useState } from 'react'
import type { Member, Section } from '@/api/generated/model'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useWidthInRem } from '@/hooks/useWidthInRem'
import { useTranslate } from '@/l10n/translate'
import { inSection, type SectionFilter } from './sectionFilter'

/** The width in rem from which the group of sections stands open. */
const wide = 48

type SectionFiltersProps = {
  members: Member[]
  sections: Section[]
  chosen: SectionFilter[]
  onChange: (chosen: SectionFilter[]) => void
}

/** The chips of the sections that switch on and off on their own, each with the number of all its members. In a narrow container they sit in a disclosure that names how many are on. */
export function SectionFilters({ members, sections, chosen, onChange }: SectionFiltersProps) {
  const translate = useTranslate()
  const id = useId()
  const [measure, width] = useWidthInRem()
  const [expanded, setExpanded] = useState(chosen.length > 0)
  const open = width >= wide
  const count = (section: SectionFilter) => members.filter((member) => inSection(member, section)).length
  const withoutSection = count('none')

  return (
    <div ref={measure} className="@container/filters">
      <details open={open || expanded} onToggle={(event) => !open && setExpanded(event.currentTarget.open)}>
        <summary className="cursor-pointer py-2 font-medium" hidden={open}>
          {translate('overview-filter-more')}
          {chosen.length > 0 && ` ${translate('overview-filter-active', { count: chosen.length })}`}
        </summary>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
          <span id={`${id}-sections`} className="basis-full text-sm text-muted-foreground @[48rem]/filters:basis-18">
            {translate('overview-filter-sections')}
          </span>
          <ToggleGroup
            type="multiple"
            className="min-w-0 flex-1"
            value={chosen}
            onValueChange={(next) => onChange(next as SectionFilter[])}
            aria-labelledby={`${id}-sections`}
          >
            {sections.map((section) => (
              <ToggleGroupItem key={section.id} value={String(section.id)} className="max-w-full text-left wrap-anywhere">
                {section.name} {count(`${section.id}`)}
              </ToggleGroupItem>
            ))}
            {withoutSection > 0 && (
              <ToggleGroupItem value="none">
                {translate('overview-filter-no-section')} {withoutSection}
              </ToggleGroupItem>
            )}
          </ToggleGroup>
        </div>
      </details>
    </div>
  )
}
