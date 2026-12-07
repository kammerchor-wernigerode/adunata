import type { Gathering, OverviewRow, Section as EnsembleSection } from '@/api/generated/model'
import { DayLabels } from '@/components/DayLabels'
import { Section } from '@/components/Section'
import { InvitationRow, rowColumns, sectionedRowColumns } from './InvitationRow'

function comes(row: OverviewRow): boolean {
  return row.status === 'accepted' || row.status === 'tentative'
}

/** One list of rows, with the labels of the days above it when a row holds a presence bar. */
export function RowList({ gathering, rows, sections }: { gathering: Gathering; rows: OverviewRow[]; sections: EnsembleSection[] }) {
  const sectioned = sections.length > 0
  return (
    <Section padded={false} className="@container/list">
      <ul className="divide-y divide-border">
        {rows.some(comes) && (
          <li aria-hidden="true" className={`px-4 py-1 ${sectioned ? sectionedRowColumns : rowColumns}`}>
            <span className="hidden @columns/list:block" />
            {sectioned && <span className="hidden @columns/list:block" />}
            <span className="hidden @columns/list:block" />
            <DayLabels firstDay={gathering.firstDay} lastDay={gathering.lastDay} />
          </li>
        )}
        {rows.map((row) => (
          <InvitationRow
            key={row.invitationId}
            gathering={gathering}
            row={row}
            section={sectioned ? (sections.find((section) => section.id === row.sectionId)?.name ?? '') : undefined}
          />
        ))}
      </ul>
    </Section>
  )
}
