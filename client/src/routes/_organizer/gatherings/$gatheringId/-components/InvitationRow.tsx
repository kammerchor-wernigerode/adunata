import { Link } from '@tanstack/react-router'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { StatusBadge } from '@/participation/StatusBadge'
import type { MailToAsk } from '@/components/MailQuestion'
import { Badge } from '@/components/ui/badge'
import { dayCount, formatPeriod } from '@/l10n/dates'
import { useLocale, useTranslate, type Translate } from '@/l10n/translate'
import { carSummary } from '@/routes/_organizer/gatherings/$gatheringId/-car'
import { dayOf } from '@/lib/dayOrTime'
import { MailNotice } from './MailNotice'
import { Period } from './Period'

/** The columns of a row in a wide list. The list stacks its rows below the width of its columns. */
export const rowColumns = '@columns/list:grid @columns/list:grid-cols-[minmax(9rem,13rem)_minmax(8rem,11rem)_minmax(8rem,12rem)_minmax(10rem,1fr)] @columns/list:gap-x-3'

/** The columns of a row in a wide list while sections exist, with the section between name and status. */
export const sectionedRowColumns =
  '@columns/list:grid @columns/list:grid-cols-[minmax(9rem,13rem)_minmax(4rem,9rem)_minmax(8rem,11rem)_minmax(8rem,12rem)_minmax(9.75rem,1fr)] @columns/list:gap-x-3'

function beds(translate: Translate, row: OverviewRow): string {
  if (row.beds === 'need') return translate('overview-beds-need', { count: row.bedCount ?? 0 })
  if (row.beds === 'offer') return translate('overview-beds-offer', { count: row.bedCount ?? 0 })
  return ''
}

type InvitationRowProps = {
  gathering: Gathering
  row: OverviewRow
  /** The name of the member's section, empty without one, or undefined while no section exists. */
  section: string | undefined
  onAsk: (mail: MailToAsk) => void
}

/** One invitation of the overview: name and status on the first line of a stacked row, the section on a line of its own or in a column between name and status, the presence bar of a member who comes, the details and comment, and the notice about a failed mail or a revoked link. A member who is not notified yet carries that below the status, and an inactive member of a gathering in a project carries "Inactive". */
export function InvitationRow({ gathering, row, section, onAsk }: InvitationRowProps) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const comes = row.status === 'accepted' || row.status === 'tentative'
  const period = formatPeriod(row, dayCount(dayOf(gathering.start), dayOf(gathering.end)), locale, translate)
  const details = comes
    ? [period === translate('overview-whole-gathering') ? '' : period, beds(translate, row), carSummary(translate, row)].filter(Boolean).join(', ')
    : ''
  return (
    <li className={`flex flex-wrap items-start justify-between gap-x-3 gap-y-1 px-4 py-2.5 ${section === undefined ? rowColumns : sectionedRowColumns} @columns/list:items-center`}>
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @columns/list:-order-2">
        <Link
          to="/gatherings/$gatheringId/invitations/$invitationId"
          params={{ gatheringId: String(gathering.id), invitationId: String(row.invitationId) }}
          className="min-w-0 font-medium break-words"
        >
          {row.firstName} {row.lastName}
        </Link>
        {!row.active && gathering.projectIds.length > 0 && (
          <Badge variant="outline" className="border-dashed text-muted-foreground">
            {translate('member-inactive')}
          </Badge>
        )}
      </span>
      <span className="flex min-w-0 flex-col items-start gap-0.5">
        <StatusBadge status={row.status} />
        {!row.notified && <span className="text-sm text-muted-foreground">{translate('notify-not-notified')}</span>}
      </span>
      {section !== undefined && (
        <span className="min-w-0 basis-full text-sm break-words @columns/list:-order-1 @max-columns/list:empty:hidden">{section}</span>
      )}
      <span className="min-w-0 basis-full @max-columns/list:empty:hidden">{comes && <Period gathering={gathering} row={row} label={period} />}</span>
      <span className="flex min-w-0 basis-full flex-col gap-1 text-sm text-muted-foreground @max-columns/list:empty:hidden">
        {details && <span>{details}</span>}
        {comes && row.outsideSpan && <span className="font-semibold text-foreground">{translate('overview-outside-span')}</span>}
        {row.comment && <span className="max-w-reading break-words">{translate('overview-comment', { comment: row.comment })}</span>}
        <MailNotice row={row} gathering={gathering} onAsk={onAsk} />
      </span>
    </li>
  )
}
