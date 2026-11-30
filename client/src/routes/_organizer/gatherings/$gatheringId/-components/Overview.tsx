import { Check, Circle, CircleQuestionMark, X, type LucideIcon } from 'lucide-react'
import { Section } from '@/components/Section'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { getListInvitationsQueryKey, getOverviewQueryKey, useOverview } from '@/api/generated/api'
import type { Gathering, InvitationStatus } from '@/api/generated/model'
import { RadioGroup, RadioGroupChip } from '@/components/ui/radio-group'
import { useTranslate, type Translate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'
import { DownloadOverview } from './DownloadOverview'
import { OverviewTable } from './OverviewTable'
import { RemindPending } from './RemindPending'

type Filter = 'all' | InvitationStatus
const statuses: InvitationStatus[] = ['accepted', 'tentative', 'declined', 'pending']
const icons: Record<InvitationStatus, LucideIcon> = {
  accepted: Check,
  tentative: CircleQuestionMark,
  declined: X,
  pending: Circle,
}

function bedBalance(translate: Translate, balance: number): string {
  if (balance > 0) return translate('overview-bed-surplus', { count: balance })
  if (balance < 0) return translate('overview-bed-shortage', { count: -balance })
  return translate('overview-bed-even')
}

/** Totals, filter and the table of every invitation of a gathering. */
export function Overview({ gathering }: { gathering: Gathering }) {
  const translate = useTranslate()
  const overview = useOverview(gathering.id)
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<Filter>('all')
  const [notice, setNotice] = useState('')
  const data = dataOf(overview.data)
  if (!data) return null
  const { rows, totals } = data
  const shown = filter === 'all' ? rows : rows.filter((row) => row.status === filter)
  const remindable = rows.filter((row) => row.status === 'pending' && row.linkActive).length
  const remindOpen = !gathering.cancelled && !gathering.begun && !gathering.deadlinePassed

  async function reminded(message: string) {
    await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(gathering.id) })
    await queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(gathering.id) })
    setNotice(message)
  }

  return (
    <section aria-labelledby="overview-heading" className="flex flex-col gap-4">
      <h2 id="overview-heading" className="sr-only">
        {translate('overview-title')}
      </h2>
      <Section padded={false} className="overflow-hidden">
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))]">
          {statuses.map((status) => {
            const Icon = icons[status]
            return (
              <div key={status} className="-ml-px border-l border-border px-3 py-2">
                <dt className="text-sm text-muted-foreground">{translate(`overview-total-${status}`)}</dt>
                <dd className="flex items-center gap-1 font-heading text-2xl font-[650] tabular-nums">
                  <Icon aria-hidden="true" strokeWidth={3} className="size-4 text-muted-foreground" />
                  {totals[status]}
                </dd>
              </div>
            )
          })}
          <div className="-ml-px border-l border-border px-3 py-2">
            <dt className="text-sm text-muted-foreground">{translate('overview-beds-needed')}</dt>
            <dd className="font-heading text-2xl font-[650] tabular-nums">{totals.bedsNeeded}</dd>
          </div>
          <div className="-ml-px border-l border-border px-3 py-2">
            <dt className="text-sm text-muted-foreground">{translate('overview-beds-offered')}</dt>
            <dd className="font-heading text-2xl font-[650] tabular-nums">{totals.bedsOffered}</dd>
            <dd className="text-sm text-muted-foreground">
              {bedBalance(translate, totals.bedsOffered - totals.bedsNeeded)}
            </dd>
          </div>
          <div className="-ml-px border-l border-border px-3 py-2">
            <dt className="text-sm text-muted-foreground">{translate('overview-cars')}</dt>
            <dd className="font-heading text-2xl font-[650] tabular-nums">{totals.cars}</dd>
          </div>
          <div className="-ml-px border-l border-border px-3 py-2">
            <dt className="text-sm text-muted-foreground">{translate('overview-free-seats-total')}</dt>
            <dd className="font-heading text-2xl font-[650] tabular-nums">{totals.freeSeats}</dd>
          </div>
        </dl>
      </Section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RadioGroup
          variant="chip"
          className="w-auto"
          value={filter}
          onValueChange={(value) => setFilter(value as Filter)}
          aria-label={translate('overview-filter')}
        >
          <RadioGroupChip value="all">{translate('overview-filter-all', { count: rows.length })}</RadioGroupChip>
          {statuses.map((status) => (
            <RadioGroupChip key={status} value={status}>
              {translate(`overview-filter-${status}`)}
            </RadioGroupChip>
          ))}
        </RadioGroup>
        {remindOpen && remindable > 0 && <RemindPending gathering={gathering} count={remindable} onReminded={reminded} />}
      </div>
      <p role="status" className="text-sm empty:hidden">
        {notice}
      </p>
      <OverviewTable gathering={gathering} rows={shown} />
      <DownloadOverview gatheringId={gathering.id} />
    </section>
  )
}
