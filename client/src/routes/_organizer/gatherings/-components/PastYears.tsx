import type { ListedGathering } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'
import { GatheringList } from '@/participation/GatheringList'
import { dayOf } from '@/lib/dayOrTime'
import { useYearChoices, type YearStore } from './pastYearsStorage'
import { groupByYear } from './projectGroups'
import { YearBox } from './YearBox'

type PastYearsProps = {
  gatherings: ListedGathering[]
  /** The heading that holds the button of each year. */
  heading: 'h3' | 'h4'
  store: YearStore
}

/** Past gatherings by the year of their first day, keeping the order of the list. */
export function PastYears({ gatherings, heading, store }: PastYearsProps) {
  const translate = useTranslate()
  const { isOpen, choose } = useYearChoices(store)

  return (
    <div className="flex flex-col gap-4 edge-to-edge:gap-2">
      {groupByYear(gatherings, (listed) => dayOf(listed.gathering.start).slice(0, 4)).map(({ year, items }, index) => (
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
