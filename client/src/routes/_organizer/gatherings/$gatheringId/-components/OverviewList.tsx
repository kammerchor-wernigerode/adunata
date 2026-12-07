import type { Gathering, OverviewRow, Section } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'
import { RowList } from './RowList'
import { statuses } from './rows'

/** The rows of the overview, in one list or in a list per status under its heading. Labels of the days stand above each list with presence bars. */
export function OverviewList({ gathering, rows, sections, grouped }: { gathering: Gathering; rows: OverviewRow[]; sections: Section[]; grouped: boolean }) {
  const translate = useTranslate()
  if (!grouped) return <RowList gathering={gathering} rows={rows} sections={sections} />
  return (
    <div className="flex flex-col gap-2">
      {statuses
        .map((status) => [status, rows.filter((row) => row.status === status)] as const)
        .filter(([, group]) => group.length > 0)
        .map(([status, group]) => (
          <div key={status} className="flex flex-col gap-2">
            <h2 className="mt-3 text-base">
              {translate('overview-group-heading', { status: translate(`status-${status}`), count: group.length })}
            </h2>
            <RowList gathering={gathering} rows={group} sections={sections} />
          </div>
        ))}
    </div>
  )
}
