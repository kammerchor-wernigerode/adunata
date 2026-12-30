import type { Gathering, OverviewRow, Section } from '@/api/generated/model'
import type { MailToAsk } from '@/components/MailQuestion'
import { useTranslate } from '@/l10n/translate'
import type { Grouping } from '@/participation/overviewStore'
import { RowList } from './RowList'
import { statuses } from './rows'

type OverviewListProps = { gathering: Gathering; rows: OverviewRow[]; sections: Section[]; grouping: Grouping; onAsk: (mail: MailToAsk) => void }

type Group = { key: string; name: string; rows: OverviewRow[] }

/** The rows of the overview, in one list or in a list per status or section under its heading. Labels of the days stand above each list with presence bars. */
export function OverviewList({ gathering, rows, sections, grouping, onAsk }: OverviewListProps) {
  const translate = useTranslate()
  if (grouping === 'none') return <RowList gathering={gathering} rows={rows} sections={sections} onAsk={onAsk} />
  const groups: Group[] =
    grouping === 'status'
      ? statuses.map((status) => ({ key: status, name: translate(`status-${status}`), rows: rows.filter((row) => row.status === status) }))
      : [
          ...sections.map((section) => ({ key: String(section.id), name: section.name, rows: rows.filter((row) => row.sectionId === section.id) })),
          { key: 'none', name: translate('overview-filter-no-section'), rows: rows.filter((row) => !sections.some((section) => section.id === row.sectionId)) },
        ]
  return (
    <div className="flex flex-col gap-2">
      {groups
        .filter((group) => group.rows.length > 0)
        .map((group) => (
          <div key={group.key} className="flex flex-col gap-2">
            <h2 className="mt-3 text-base wrap-anywhere">{translate('overview-group-heading', { name: group.name, count: group.rows.length })}</h2>
            <RowList gathering={gathering} rows={group.rows} sections={grouping === 'section' ? [] : sections} onAsk={onAsk} />
          </div>
        ))}
    </div>
  )
}
