import type { ListedGathering } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'
import { GatheringList } from '@/components/GatheringList'
import { useYearChoices } from './pastYearsStorage'
import { groupByYear } from './projectGroups'
import { YearBox } from './YearBox'

type PastYearsProps = {
  gatherings: ListedGathering[]
  /** The heading that holds the button of each year. */
  heading: 'h3' | 'h4'
  /** The key under which the device remembers the open years. */
  storageKey: string
}

/** Past gatherings by the year of their first day, keeping the order of the list. */
export function PastYears({ gatherings, heading, storageKey }: PastYearsProps) {
  const translate = useTranslate()
  const { isOpen, choose } = useYearChoices(storageKey)

  return (
    <div className="flex flex-col gap-4 @max-columns/page:gap-2">
      {groupByYear(gatherings, (listed) => listed.gathering.firstDay.slice(0, 4)).map(({ year, items }, index) => (
        <YearBox
          key={year}
          year={year}
          count={translate('gatherings-count', { count: items.length })}
          heading={heading}
          open={isOpen(year, index)}
          onOpenChange={(open) => choose(year, open)}
        >
          <GatheringList gatherings={items} />
        </YearBox>
      ))}
    </div>
  )
}
