import { Link } from '@tanstack/react-router'
import type { MemberGathering } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { StatusBadge } from '@/participation/StatusBadge'
import { formatSpan } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'

/** The section "Gatherings" of the page of one member in a project: per gathering its title as a link to the member's invitation there, its days and the response, or "taken out" without a link. A cancelled gathering shows "Cancelled" in place of the response, and only a gathering that has not ended names a member not notified yet. */
export function MemberGatherings({ gatherings }: { gatherings: MemberGathering[] }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  return (
    <Section aria-labelledby="member-gatherings-heading">
      <h2 id="member-gatherings-heading" className="mb-2">
        {translate('project-gatherings')}
      </h2>
      {gatherings.length === 0 ? (
        <p className="text-muted-foreground">{translate('project-no-gatherings')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {gatherings.map((gathering) => (
            <li key={gathering.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2.5">
              <span className="flex min-w-0 flex-col">
                {gathering.takenOut ? (
                  <span className="font-medium wrap-anywhere">{gathering.title}</span>
                ) : (
                  <Link
                    to="/gatherings/$gatheringId/invitations/$invitationId"
                    params={{ gatheringId: String(gathering.id), invitationId: String(gathering.invitationId) }}
                    className="font-medium wrap-anywhere"
                  >
                    {gathering.title}
                  </Link>
                )}
                <span className="text-sm text-muted-foreground">{formatSpan(gathering.firstDay, gathering.lastDay, locale)}</span>
              </span>
              {gathering.takenOut || gathering.cancelled ? (
                <span className="text-sm text-muted-foreground">{translate(gathering.takenOut ? 'taken-out-state' : 'gathering-cancelled')}</span>
              ) : (
                <span className="flex min-w-0 flex-col items-start gap-0.5">
                  <StatusBadge status={gathering.status} />
                  {!gathering.notified && !gathering.ended && <span className="text-sm text-muted-foreground">{translate('notify-not-notified')}</span>}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
