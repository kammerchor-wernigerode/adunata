import { ChevronDownIcon } from 'lucide-react'
import { useId, type Ref } from 'react'
import type { OverviewRow, Section } from '@/api/generated/model'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { RadioGroup } from '@/components/ui/radio-group'
import { chipOnPage, RadioGroupChip, wrappingChip } from '@/components/ui/radio-group-chip'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useWidthInRem } from '@/hooks/useWidthInRem'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'
import { bedTests, carTests, inSection, statuses, type BedFilter, type CarFilter, type Criteria, type SectionFilter, type StatusFilter } from './rows'

/** The width in rem from which the groups of sections, beds and cars stand open. */
const wide = 48

type OverviewFiltersProps = {
  rows: OverviewRow[]
  sections: Section[]
  criteria: Criteria
  onChange: (criteria: Criteria) => void
  expanded: boolean
  onExpandedChange: (expanded: boolean) => void
  needChip: Ref<HTMLButtonElement>
}

/** The status chips as a radio group, and the chips of sections, beds and cars that switch on and off on their own. In a narrow container the chips of sections, beds and cars sit in a disclosure that names how many are on, in a wide one they stand open without its trigger. */
export function OverviewFilters({ rows, sections, criteria, onChange, expanded, onExpandedChange, needChip }: OverviewFiltersProps) {
  const translate = useTranslate()
  const id = useId()
  const [measure, width] = useWidthInRem()
  const open = width >= wide
  const active = criteria.sections.length + criteria.beds.length + criteria.cars.length
  const label = 'basis-full text-sm text-muted-foreground @[48rem]/filters:basis-18'
  const line = 'flex flex-wrap items-center gap-x-3 gap-y-1.5'
  const count = (test: (row: OverviewRow) => boolean) => rows.filter(test).length
  const withoutSection = count((row) => inSection(row, 'none'))

  return (
    <div ref={measure} className="@container/filters flex flex-col gap-2">
      <div className={line}>
        <span id={`${id}-status`} className={label}>
          {translate('overview-filter-status')}
        </span>
        <RadioGroup
          variant="chip"
          className="w-auto"
          value={criteria.status}
          onValueChange={(value) => onChange({ ...criteria, status: value as StatusFilter })}
          aria-labelledby={`${id}-status`}
        >
          <RadioGroupChip value="all" className={chipOnPage}>{translate('overview-filter-all', { count: rows.length })}</RadioGroupChip>
          {statuses.map((status) => (
            <RadioGroupChip key={status} value={status} className={chipOnPage}>
              {translate(`overview-filter-${status}`)} {count((row) => row.status === status)}
            </RadioGroupChip>
          ))}
        </RadioGroup>
      </div>
      <Collapsible open={open || expanded} onOpenChange={onExpandedChange} className="flex flex-col gap-2">
        {!open && (
          <CollapsibleTrigger asChild>
            <Button variant="outline" className="group h-auto min-h-11 self-start py-2 text-left whitespace-normal bg-background aria-expanded:bg-background disabled:bg-background">
              {translate('overview-filter-more')}
              {active > 0 && ` ${translate('overview-filter-active', { count: active })}`}
              <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
        )}
        <CollapsibleContent className="flex flex-col gap-2">
          {sections.length > 0 && (
            <div className={line}>
              <span id={`${id}-sections`} className={label}>
                {translate('overview-filter-sections')}
              </span>
              <ToggleGroup
                type="multiple"
                value={criteria.sections}
                onValueChange={(chosen) => onChange({ ...criteria, sections: chosen as SectionFilter[] })}
                aria-labelledby={`${id}-sections`}
              >
                {sections.map((section) => (
                  <ToggleGroupItem key={section.id} value={String(section.id)} className={cn(wrappingChip, chipOnPage)}>
                    {section.name} {count((row) => inSection(row, `${section.id}`))}
                  </ToggleGroupItem>
                ))}
                {withoutSection > 0 && (
                  <ToggleGroupItem value="none" className={cn(wrappingChip, chipOnPage)}>
                    {translate('overview-filter-no-section')} {withoutSection}
                  </ToggleGroupItem>
                )}
              </ToggleGroup>
            </div>
          )}
          <div className={line}>
            <span id={`${id}-beds`} className={label}>
              {translate('overview-filter-beds')}
            </span>
            <ToggleGroup
              type="multiple"
              value={criteria.beds}
              onValueChange={(beds) => onChange({ ...criteria, beds: beds as BedFilter[] })}
              aria-labelledby={`${id}-beds`}
            >
              <ToggleGroupItem ref={needChip} value="need" className={chipOnPage}>
                {translate('overview-filter-need')} {count(bedTests.need)}
              </ToggleGroupItem>
              <ToggleGroupItem value="offer" className={chipOnPage}>
                {translate('overview-filter-offer')} {count(bedTests.offer)}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className={line}>
            <span id={`${id}-cars`} className={label}>
              {translate('overview-filter-cars')}
            </span>
            <ToggleGroup
              type="multiple"
              value={criteria.cars}
              onValueChange={(cars) => onChange({ ...criteria, cars: cars as CarFilter[] })}
              aria-labelledby={`${id}-cars`}
            >
              <ToggleGroupItem value="car" className={chipOnPage}>
                {translate('overview-filter-car')} {count(carTests.car)}
              </ToggleGroupItem>
              <ToggleGroupItem value="no-car" className={chipOnPage}>
                {translate('overview-filter-no-car')} {count(carTests['no-car'])}
              </ToggleGroupItem>
              <ToggleGroupItem value="ride" className={chipOnPage}>
                {translate('overview-filter-ride')} {count(carTests.ride)}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
