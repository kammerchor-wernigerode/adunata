import { Link } from '@tanstack/react-router'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { DayLabels } from '@/components/DayLabels'
import { Section } from '@/components/Section'
import { StatusBadge } from '@/components/StatusBadge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useTranslate, type Translate } from '@/l10n/translate'
import { carSummary } from '@/lib/car'
import { MailNotice } from './MailNotice'
import { Period } from './Period'

const cell = 'px-4 py-2 align-top whitespace-normal @max-columns:flex @max-columns:flex-wrap @max-columns:gap-x-3 @max-columns:px-0 @max-columns:py-0.5'
const label = 'sr-only @max-columns:not-sr-only @max-columns:min-w-24 @max-columns:text-sm @max-columns:text-muted-foreground'

function beds(translate: Translate, row: OverviewRow): string {
  if (row.beds === 'need') return translate('overview-beds-need', { count: row.bedCount ?? 0 })
  if (row.beds === 'offer') return translate('overview-beds-offer', { count: row.bedCount ?? 0 })
  return '–'
}

export function OverviewTable({ gathering, rows }: { gathering: Gathering; rows: OverviewRow[] }) {
  const translate = useTranslate()
  const columns = ['name', 'status', 'period', 'beds', 'car', 'comment', 'actions'] as const
  return (
    <Section padded={false} className="@container overflow-hidden">
      <Table className="@max-columns:block">
        <TableHeader className="bg-muted text-sm @max-columns:hidden">
          <TableRow className="hover:bg-transparent">
            {columns.map((column) => (
              <TableHead key={column} scope="col" className="h-auto px-4 py-2 align-bottom text-muted-foreground">
                {translate(`overview-column-${column}`)}
                {column === 'period' && <DayLabels firstDay={gathering.firstDay} lastDay={gathering.lastDay} className="mt-1" />}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="@max-columns:block">
          {rows.map((row) => (
            <TableRow key={row.invitationId} className="even:bg-muted/50 @max-columns:block @max-columns:px-4 @max-columns:py-2">
              <TableCell className={cell}>
                <span className={label}>{translate('overview-column-name')}</span>
                <Link
                  to="/gatherings/$gatheringId/invitations/$invitationId"
                  params={{ gatheringId: String(gathering.id), invitationId: String(row.invitationId) }}
                >
                  {row.firstName} {row.lastName}
                </Link>
              </TableCell>
              <TableCell className={cell}>
                <span className={label}>{translate('overview-column-status')}</span>
                <StatusBadge status={row.status} />
              </TableCell>
              <TableCell className={`${cell} whitespace-nowrap @max-columns:whitespace-normal`}>
                <span className={label}>{translate('overview-column-period')}</span>
                <Period gathering={gathering} row={row} />
              </TableCell>
              <TableCell className={cell}>
                <span className={label}>{translate('overview-column-beds')}</span>
                <span>{beds(translate, row)}</span>
              </TableCell>
              <TableCell className={cell}>
                <span className={label}>{translate('overview-column-car')}</span>
                <span>{carSummary(translate, row)}</span>
              </TableCell>
              <TableCell className={`${cell} text-muted-foreground`}>
                <span className={label}>{translate('overview-column-comment')}</span>
                <span className="break-words">{row.comment ?? '–'}</span>
              </TableCell>
              <TableCell className={`${cell} @max-columns:empty:hidden`}>
                <MailNotice row={row} gathering={gathering} labelClassName={label} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  )
}
