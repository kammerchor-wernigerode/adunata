import { ChevronDownIcon } from 'lucide-react'
import { useState } from 'react'
import type { ListedGathering } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useTranslate } from '@/l10n/translate'
import { GatheringList } from '@/components/GatheringList'
import { readYearChoices, storeYearChoices } from './pastYearsStorage'

type Year = { year: string; gatherings: ListedGathering[] }

/** Groups gatherings by the year of their first day, keeping the order of the list. */
function groupByYear(gatherings: ListedGathering[]): Year[] {
  const years: Year[] = []
  for (const listed of gatherings) {
    const year = listed.gathering.firstDay.slice(0, 4)
    const last = years.at(-1)
    if (last?.year === year) last.gatherings.push(listed)
    else years.push({ year, gatherings: [listed] })
  }
  return years
}

export function PastYears({ gatherings }: { gatherings: ListedGathering[] }) {
  const translate = useTranslate()
  const [choices, setChoices] = useState(readYearChoices)

  function choose(year: string, open: boolean) {
    const next = { ...choices, [year]: open }
    setChoices(next)
    storeYearChoices(next)
  }

  return (
    <div className="flex flex-col gap-4 @max-columns/page:gap-2">
      {groupByYear(gatherings).map(({ year, gatherings: ofYear }, index) => (
        <Collapsible key={year} open={choices[year] ?? index === 0} onOpenChange={(open) => choose(year, open)} asChild>
          <Section padded={false} className="overflow-hidden">
            <h3>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" className="group h-auto w-full justify-start rounded-none px-4 py-3 font-heading font-[650] aria-expanded:bg-transparent">
                  {year}{' '}
                  <span className="font-sans text-sm font-normal text-muted-foreground">
                    {translate('gatherings-count', { count: ofYear.length })}
                  </span>
                  <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
                </Button>
              </CollapsibleTrigger>
            </h3>
            <CollapsibleContent className="border-t border-border">
              <GatheringList gatherings={ofYear} />
            </CollapsibleContent>
          </Section>
        </Collapsible>
      ))}
    </div>
  )
}
