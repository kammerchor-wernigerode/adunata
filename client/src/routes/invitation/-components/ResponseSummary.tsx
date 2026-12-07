import { useEffect, useRef } from 'react'
import type { ResponseValues } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { dayCount, formatPeriod } from '@/l10n/dates'
import { useLocale, useTranslate, type Translate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

function rows(values: ResponseValues, days: number, locale: string, translate: Translate): [string, string][] {
  const found: [string, string][] = [[translate('response-summary-status'), translate(`response-status-${values.status}`)]]
  if (values.status !== 'declined') {
    const period = values.arrival || values.departure ? formatPeriod(values, days, locale, translate) : translate('response-when-whole')
    found.push([translate('response-summary-period'), period])
    if (values.beds === 'need' || values.beds === 'offer') {
      found.push([translate('response-beds'), translate(`response-summary-beds-${values.beds}`, { count: values.bedCount ?? 0 })])
    } else if (values.beds === 'none') {
      found.push([translate('response-beds'), translate('response-beds-none')])
    }
    if (values.car === 'drive') found.push([translate('response-summary-car'), translate('response-summary-car-yes', { count: values.freeSeats ?? 0 })])
    if (values.car === 'none') found.push([translate('response-summary-car'), translate('response-car-no')])
    if (values.car === 'ride') found.push([translate('response-summary-car'), translate('response-car-ride')])
  }
  if (values.comment) found.push([translate('response-summary-comment'), values.comment])
  return found
}

/** A stored response as a list of its values. Right after saving it opens with a success alert whose heading takes the focus. When the member returns, it carries the heading "Your response" instead. */
export function ResponseSummary({
  values,
  firstDay,
  lastDay,
  saved,
  changeable,
  onChange,
}: {
  values: ResponseValues
  firstDay: string
  lastDay: string
  saved: boolean
  changeable?: string
  onChange?: () => void
}) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (saved) heading.current?.focus()
  }, [saved])

  const title = (
    <h2 ref={heading} tabIndex={-1} className={cn(saved && 'font-sans text-base font-semibold')}>
      {translate(saved ? 'response-saved-title' : 'response-yours-title')}
    </h2>
  )

  return (
    <Section>
      <div role="status">{saved && <Alert variant="success">{title}</Alert>}</div>
      {!saved && title}
      <div className="@container mt-3">
        <dl className="grid grid-cols-1 gap-x-4 @xs:grid-cols-[auto_1fr] @xs:gap-y-1">
          {rows(values, dayCount(firstDay, lastDay), locale, translate).map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="mb-2 min-w-0 wrap-break-word whitespace-pre-line @xs:mb-0">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {changeable && <p className="mt-3 text-sm text-muted-foreground">{changeable}</p>}
      {onChange && (
        <Button type="button" variant="outline" className="mt-4" onClick={onChange}>
          {translate('response-change')}
        </Button>
      )}
    </Section>
  )
}
