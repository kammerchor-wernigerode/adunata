import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { getListInvitationsQueryKey, getOverviewQueryKey } from '@/api/generated/api'
import type { Gathering, Overview, OverviewRow, Section } from '@/api/generated/model'
import { NoMatch } from '@/components/NoMatch'
import { SearchField } from '@/components/SearchField'
import { SelectField } from '@/components/SelectField'
import { Alert } from '@/components/ui/alert'
import { Label } from '@/components/ui/label'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useLocale, useTranslate, type Message, type Translate } from '@/l10n/translate'
import { dayOf } from '@/lib/dayOrTime'
import { resultRendered } from '@/lib/resultRendered'
import { changeOverviewView, noFilter, useOverviewView, type Criteria, type Grouping, type SectionFilter, type Sort } from '@/participation/overviewStore'
import { DownloadOverview } from './DownloadOverview'
import { OverviewFilters } from './OverviewFilters'
import { OverviewList } from './OverviewList'
import { OverviewSummary } from './OverviewSummary'
import { Staffing } from './Staffing'
import { onOneLineWithRoom, upToWidthOfOtherLabel } from './labelWidth'
import { isSameMember, matches, sortRows, withAvailableSections } from './rows'

function filterNames(translate: Translate, sections: Section[], { term, status, beds, cars, sections: chosen }: Criteria): string[] {
  const sectionName = (filter: SectionFilter) =>
    filter === 'none' ? translate('overview-filter-no-section') : (sections.find((section) => String(section.id) === filter)?.name ?? '')
  return [
    ...(status === 'all' ? [] : [translate(`overview-filter-${status}`)]),
    ...chosen.map(sectionName),
    ...beds.map((bed) => translate(`overview-filter-${bed}`)),
    ...cars.map((car) => translate(`overview-filter-${car}`)),
    ...(term.trim() ? [translate('overview-count-search', { term: term.trim() })] : []),
  ]
}

function emptyMessage(translate: Translate, sections: Section[], criteria: Criteria): string {
  const term = criteria.term.trim()
  const filtered = filterNames(translate, sections, { ...criteria, term: '' }).length > 0
  if (term && filtered) return translate('overview-empty-both', { term })
  if (term) return translate('overview-empty-search', { term })
  return translate('overview-empty-filters')
}

export function OverviewContent({ gathering, overview, lastState }: { gathering: Gathering; overview: Overview; lastState: ReactNode }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const id = useId()
  const queryClient = useQueryClient()
  const { criteria: chosen, expanded, sort, grouping: chosenGrouping } = useOverviewView(gathering.id)
  const [notice, setNotice] = useState<Message>()
  const [focusNotice, setFocusNotice] = useState(false)
  const [takenOut, setTakenOut] = useState<{ row: OverviewRow; listed: number[]; left: boolean }>()
  const needChip = useRef<HTMLButtonElement>(null)
  const countLine = useRef<HTMLParagraphElement>(null)
  const { rows, sections } = overview
  const criteria = withAvailableSections(chosen, rows, sections)
  const takenOutStands = takenOut !== undefined && rows.some((row) => isSameMember(row, takenOut.row, takenOut.listed))
  if (takenOut && takenOut.left === takenOutStands) setTakenOut(takenOutStands ? undefined : { ...takenOut, left: true })

  useEffect(() => {
    if (criteria.sections.length < chosen.sections.length) setCriteria(criteria)
  })

  const grouping = chosenGrouping === 'section' && sections.length === 0 ? 'status' : chosenGrouping
  const takenOutText = takenOut && <Alert variant="error">{translate('error-invitation-gone')}</Alert>
  if (rows.length === 0) {
    return (
      <>
        {takenOutText && <div role="alert">{takenOutText}</div>}
        {(gathering.cancelled || gathering.ended) && (
          <p ref={countLine} tabIndex={-1} className="text-muted-foreground">
            {translate('gatherings-cancelled-invitees', { count: 0 })}
          </p>
        )}
      </>
    )
  }
  const shown = sortRows(
    rows.filter((row) => matches(row, criteria)),
    sort,
    dayOf(gathering.start),
    locale,
  )
  const names = filterNames(translate, sections, criteria)

  function setCriteria(next: Criteria) {
    changeOverviewView(gathering.id, { criteria: next })
  }

  async function reminded(message: Message) {
    void queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(gathering.id) })
    await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(gathering.id) })
    setFocusNotice(false)
    setNotice(message)
  }

  async function notified(message: Message) {
    await reminded(message)
    setFocusNotice(true)
  }

  async function showTakenOut(gone: OverviewRow | undefined) {
    setTakenOut(gone && { row: gone, listed: rows.map((row) => row.invitationId), left: false })
    if (!gone) return
    void queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(gathering.id) })
    await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(gathering.id) })
    await resultRendered()
    const nextPlace = countLine.current ?? document.getElementById('invitations-heading')
    if (nextPlace && focusRestsOn(nextPlace)) nextPlace.focus()
  }

  function showMissingBeds() {
    flushSync(() => {
      changeOverviewView(gathering.id, { expanded: true, criteria: criteria.beds.includes('need') ? criteria : { ...criteria, beds: [...criteria.beds, 'need'] } })
    })
    needChip.current?.focus()
  }

  function filterAndFocusCount(next: Criteria) {
    flushSync(() => setCriteria(next))
    countLine.current?.focus()
  }

  function filterFromStaffing(next: Criteria) {
    filterAndFocusCount(next)
    countLine.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="flex flex-col gap-4">
      <OverviewSummary
        gathering={gathering}
        overview={overview}
        lastState={lastState}
        notice={notice}
        focusNotice={focusNotice}
        onReminded={reminded}
        onNotified={notified}
        onMissingBeds={showMissingBeds}
      />
      {sections.length > 0 && <Staffing rows={rows} sections={sections} criteria={criteria} onFilter={filterFromStaffing} />}
      <SearchField label={translate('overview-search')} value={criteria.term} onChange={(term) => setCriteria({ ...criteria, term })} className="*:data-[slot=input]:bg-background" />
      <OverviewFilters
        rows={rows}
        sections={sections}
        criteria={criteria}
        onChange={setCriteria}
        expanded={expanded}
        onExpandedChange={(open) => changeOverviewView(gathering.id, { expanded: open })}
        needChip={needChip}
      />
      <div className="flex flex-col gap-4 @reading/page:flex-row @reading/page:flex-wrap">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Label htmlFor={`${id}-sort`} data-other-label={translate('overview-group-by')} className={upToWidthOfOtherLabel}>
            <span className={onOneLineWithRoom}>{translate('overview-sort')}</span>
          </Label>
          <SelectField
            id={`${id}-sort`}
            onPage
            label={translate('overview-sort')}
            value={sort}
            onChange={(value) => changeOverviewView(gathering.id, { sort: value as Sort })}
            options={[
              { value: 'name', label: translate('overview-sort-name') },
              { value: 'arrival', label: translate('overview-sort-arrival') },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Label htmlFor={`${id}-group`} data-other-label={translate('overview-sort')} className={upToWidthOfOtherLabel}>
            <span className={onOneLineWithRoom}>{translate('overview-group-by')}</span>
          </Label>
          <SelectField
            id={`${id}-group`}
            onPage
            label={translate('overview-group-by')}
            value={grouping}
            onChange={(value) => changeOverviewView(gathering.id, { grouping: value as Grouping })}
            onPickShown={() => changeOverviewView(gathering.id, { grouping })}
            options={[
              { value: 'status', label: translate('overview-group-status') },
              ...(sections.length > 0 ? [{ value: 'section', label: translate('overview-group-section') }] : []),
              { value: 'none', label: translate('overview-group-none') },
            ]}
          />
        </div>
      </div>
      <p ref={countLine} tabIndex={-1} role="status" className="max-w-reading text-sm wrap-anywhere text-muted-foreground">
        {names.length === 0
          ? translate('overview-count', { total: rows.length })
          : translate('overview-count-filtered', { shown: shown.length, total: rows.length, filters: names.join(', ') })}
      </p>
      <div role="alert" className="empty:hidden">
        {takenOutText}
      </div>
      {shown.length > 0 ? (
        <OverviewList gathering={gathering} rows={shown} sections={sections} grouping={grouping} onTakenOut={showTakenOut} />
      ) : (
        <NoMatch message={emptyMessage(translate, sections, criteria)} onReset={() => filterAndFocusCount(noFilter)} />
      )}
      <DownloadOverview key={gathering.id} gatheringId={gathering.id} />
    </div>
  )
}
