import { TriangleAlert } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import type { Gathering, Overview } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { TallyBar } from '@/participation/TallyBar'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useTranslate, type Message, type Translate } from '@/l10n/translate'
import { NotifyMembers } from './NotifyMembers'
import { bedTests, statuses } from './rows'
import { RemindPending } from './RemindPending'

function bedSentence(translate: Translate, { rows, totals }: Overview): string {
  const needing = rows.filter(bedTests.need).length
  const offering = rows.filter(bedTests.offer).length
  const need = needing > 0 ? translate('overview-beds-people-need', { people: needing, beds: totals.bedsNeeded }) : translate('overview-beds-nobody')
  const offer = offering > 0 ? `, ${translate('overview-beds-people-offer', { people: offering, beds: totals.bedsOffered })}` : ''
  return `${need}${offer}.`
}

type OverviewSummaryProps = {
  gathering: Gathering
  overview: Overview
  notice?: Message
  lastState: ReactNode
  /** Whether the notice takes the focus when it appears, because the action that led to it is gone. */
  focusNotice: boolean
  onReminded: (notice: Message) => Promise<void>
  onNotified: (notice: Message) => Promise<void>
  onMissingBeds: () => void
}

/** The summary of the overview: how many answered, the tally bar, the count per status, the actions to remind and to notify, failed mails and one sentence each about beds and cars and one about rides when members look for one. */
export function OverviewSummary({ gathering, overview, lastState, notice, focusNotice, onReminded, onNotified, onMissingBeds }: OverviewSummaryProps) {
  const translate = useTranslate()
  const noticeAlert = useRef<HTMLDivElement>(null)
  const { rows, totals } = overview
  const answered = totals.accepted + totals.tentative + totals.declined
  const inProject = gathering.projectIds.length > 0
  const remindable = rows.filter((row) => row.status === 'pending' && row.linkActive && row.notified && (row.active || !inProject)).length
  const remindOpen = !gathering.cancelled && !gathering.begun && !gathering.deadlinePassed
  const notifiable = rows.filter((row) => row.active && !row.notified)
  const notifyOpen = !gathering.cancelled && !gathering.ended && notifiable.length > 0
  const failedMails = rows.filter((row) => row.mail === 'failed').length
  const balance = totals.bedsOffered - totals.bedsNeeded

  useEffect(() => {
    if (focusNotice && notice) noticeAlert.current?.focus()
  }, [focusNotice, notice])

  useEffect(() => {
    if (focusNotice && !notifyOpen && noticeAlert.current && focusRestsOn(noticeAlert.current)) noticeAlert.current.focus()
  }, [focusNotice, notifyOpen])

  return (
    <Section aria-label={translate('overview-title')} className="grid gap-4 @columns/page:grid-cols-[minmax(0,1fr)_min(var(--overview-side-share),var(--container-overview-side))] @columns/page:gap-8">
      <div className="flex flex-col gap-3">
        <h2 id="overview-answered" tabIndex={-1}>{translate('overview-answered', { answered, total: rows.length })}</h2>
        {lastState}
        <TallyBar accepted={totals.accepted} tentative={totals.tentative} declined={totals.declined} total={rows.length} />
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          {statuses.map((status) => (
            <span key={status}>
              <b className="font-heading text-xl font-(--font-weight-title) tabular-nums">{totals[status]}</b> {translate(`overview-total-${status}`)}
            </span>
          ))}
        </p>
        {((remindOpen && remindable > 0) || notifyOpen || failedMails > 0) && (
          <div className="flex flex-wrap items-center gap-3">
            {remindOpen && remindable > 0 && <RemindPending gathering={gathering} count={remindable} onReminded={onReminded} />}
            {notifyOpen && <NotifyMembers gathering={gathering} rows={notifiable} onNotified={onNotified} />}
            {failedMails > 0 && (
              <span className="inline-flex items-center gap-2">
                <TriangleAlert aria-hidden="true" className="size-5 shrink-0 text-warning" />
                {translate('overview-mails-failed', { count: failedMails })}
              </span>
            )}
          </div>
        )}
        <div role="status" className="empty:hidden">
          {notice && (
            <Alert ref={noticeAlert} variant="success" tabIndex={-1}>
              {translate(notice.id, notice.args)}
            </Alert>
          )}
        </div>
      </div>
      <div className="flex flex-col justify-center gap-1 border-t border-border pt-4 @columns/page:border-t-0 @columns/page:border-l @columns/page:pt-0 @columns/page:pl-8">
        <p className="max-w-reading">
          <strong>{translate('overview-beds-label')}</strong> {bedSentence(translate, overview)}
          {balance !== 0 && ' '}
          {balance < 0 && (
            <Button variant="link" className="h-auto p-0 text-base font-normal whitespace-normal" onClick={onMissingBeds}>
              {translate('overview-beds-missing', { count: -balance })}
            </Button>
          )}
          {balance > 0 && totals.bedsNeeded > 0 && translate('overview-beds-spare', { count: balance })}
        </p>
        <p className="max-w-reading">
          <strong>{translate('overview-cars-label')}</strong> {translate('overview-cars-sentence', { cars: totals.cars, seats: totals.freeSeats })}
        </p>
        {totals.rides > 0 && <p className="max-w-reading">{translate('overview-rides-sentence', { count: totals.rides })}</p>}
      </div>
    </Section>
  )
}
