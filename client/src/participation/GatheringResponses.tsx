import type { ListedGathering } from '@/api/generated/model'
import { TallyBar } from '@/participation/TallyBar'
import { formatDay } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { invitationCount } from '@/participation/invitationCount'

/** Where the responses of a gathering stand: tally bar and counts with the deadline, no invitations yet, or how many invitees heard of its cancellation, which only notified invitees did. */
export function GatheringResponses({ listed: { gathering, counts } }: { listed: ListedGathering }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const invited = invitationCount(counts)
  if (gathering.cancelled && invited > 0 && counts.notified === 0) return <p>{translate('notify-cancelled-nobody')}</p>
  if (gathering.cancelled) return <p>{translate('gatherings-cancelled-invitees', { count: counts.notified })}</p>
  if (invited === 0) return <p>{translate('gatherings-no-invitations')}</p>
  const deadline = !gathering.ended && gathering.lastDayToAnswer
  return (
    <>
      <TallyBar accepted={counts.accepted} tentative={counts.tentative} declined={counts.declined} total={invited} className="mb-1" />
      <p>{translate('gatherings-counts', { ...counts })}</p>
      {deadline && (
        <p>
          {gathering.deadlinePassed
            ? translate('gatherings-deadline-passed')
            : translate('gatherings-answer-until', { day: formatDay(deadline, locale, { day: '2-digit', month: '2-digit', year: 'numeric' }) })}
        </p>
      )}
    </>
  )
}
