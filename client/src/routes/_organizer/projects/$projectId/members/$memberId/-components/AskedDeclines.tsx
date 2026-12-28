import type { AskedDecline } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { StatusBadge } from '@/participation/StatusBadge'
import { formatSpan } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'

/** The section "Gatherings" of the page of an asked member: per declined gathering its title, its days, the response "No" and the comment below. */
export function AskedDeclines({ declines }: { declines: AskedDecline[] }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  return (
    <Section aria-labelledby="member-gatherings-heading">
      <h2 id="member-gatherings-heading" className="mb-2">
        {translate('project-gatherings')}
      </h2>
      {declines.length === 0 ? (
        <p className="text-muted-foreground">{translate('asked-no-declines')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {declines.map((decline) => (
            <li key={decline.gatheringId} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2.5">
              <span className="flex min-w-0 flex-col">
                <span className="font-medium wrap-anywhere">{decline.title}</span>
                <span className="text-sm text-muted-foreground">{formatSpan(decline.firstDay, decline.lastDay, locale)}</span>
              </span>
              <StatusBadge status="declined" />
              {decline.comment && (
                <div className="min-w-0 basis-full text-sm break-words text-muted-foreground">
                  <p className="max-w-reading wrap-anywhere">{translate('overview-comment', { comment: decline.comment })}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
