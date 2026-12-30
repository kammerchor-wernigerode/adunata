import type { Gathering, OverviewRow, Section as EnsembleSection } from '@/api/generated/model'
import { DayLabels } from '@/components/DayLabels'
import { ListSection } from '@/components/ListSection'
import type { MailToAsk } from '@/components/MailQuestion'
import { dayOf } from '@/lib/dayOrTime'
import { InvitationRow, rowColumns, sectionedRowColumns } from './InvitationRow'

type RowListProps = { gathering: Gathering; rows: OverviewRow[]; sections: EnsembleSection[]; onAsk: (mail: MailToAsk) => void }

function comes(row: OverviewRow): boolean {
  return row.status === 'accepted' || row.status === 'tentative'
}

/** One list of rows, with the labels of the days above it when a row holds a presence bar. */
export function RowList({ gathering, rows, sections, onAsk }: RowListProps) {
  const sectioned = sections.length > 0
  return (
    <ListSection>
      <ul className="divide-y divide-border">
        {rows.some(comes) && (
          <li aria-hidden="true" className={`px-4 py-1 ${sectioned ? sectionedRowColumns : rowColumns}`}>
            <span className="hidden @columns/list:block" />
            {sectioned && <span className="hidden @columns/list:block" />}
            <span className="hidden @columns/list:block" />
            <DayLabels firstDay={dayOf(gathering.start)} lastDay={dayOf(gathering.end)} />
          </li>
        )}
        {rows.map((row) => (
          <InvitationRow
            key={row.invitationId}
            gathering={gathering}
            row={row}
            onAsk={onAsk}
            section={sectioned ? (sections.find((section) => section.id === row.sectionId)?.name ?? '') : undefined}
          />
        ))}
      </ul>
    </ListSection>
  )
}
