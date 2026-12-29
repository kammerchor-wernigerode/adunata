import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { getListInvitationsQueryKey, getOverviewQueryKey, useOverview } from '@/api/generated/api'
import type { Gathering, Section } from '@/api/generated/model'
import { LoadFailed } from '@/components/LoadFailed'
import { SearchField } from '@/components/SearchField'
import { SelectField } from '@/components/SelectField'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useLocale, useTranslate, type Message, type Translate } from '@/l10n/translate'
import { availableData, sourceOf } from '@/lib/source'
import { dayOf } from '@/lib/dayOrTime'
import { changeOverviewView, noFilter, useOverviewView, type Criteria, type Grouping, type SectionFilter, type Sort } from '@/participation/overviewStore'
import { DownloadOverview } from './DownloadOverview'
import { OverviewFilters } from './OverviewFilters'
import { OverviewList } from './OverviewList'
import { OverviewSummary } from './OverviewSummary'
import { Staffing } from './Staffing'
import { matches, sortRows, withAvailableSections } from './rows'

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

/** Summary, staffing of the sections, search, filters, view and the rows of every invitation of a gathering. An open gathering without invitations shows none of it, because the section to invite stands in its place. */
export function Overview({ gathering }: { gathering: Gathering }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const id = useId()
  const overview = useOverview(gathering.id)
  const queryClient = useQueryClient()
  const { criteria: chosen, expanded, sort, grouping: chosenGrouping } = useOverviewView(gathering.id)
  const [notice, setNotice] = useState<Message>()
  const [focusNotice, setFocusNotice] = useState(false)
  const needChip = useRef<HTMLButtonElement>(null)
  const countLine = useRef<HTMLParagraphElement>(null)
  const data = availableData(overview)
  const criteria = data ? withAvailableSections(chosen, data.rows, data.sections) : chosen

  useEffect(() => {
    if (criteria.sections.length < chosen.sections.length) setCriteria(criteria)
  })

  if (sourceOf(overview).state === 'failed') {
    return (
      <div role="alert">
        <LoadFailed retry={overview.refetch} focusAfterwards="overview-title" />
      </div>
    )
  }
  if (!data) return null
  const { rows, sections } = data
  const grouping = chosenGrouping === 'section' && sections.length === 0 ? 'status' : chosenGrouping
  if (rows.length === 0 && !gathering.cancelled && !gathering.ended) return null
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

  function showMissingBeds() {
    flushSync(() => {
      changeOverviewView(gathering.id, { expanded: true, criteria: criteria.beds.includes('need') ? criteria : { ...criteria, beds: [...criteria.beds, 'need'] } })
    })
    needChip.current?.focus()
  }

  function filterFromStaffing(next: Criteria) {
    flushSync(() => setCriteria(next))
    countLine.current?.focus()
    countLine.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="flex flex-col gap-4">
      <OverviewSummary
        gathering={gathering}
        overview={data}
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Label htmlFor={`${id}-sort`}>
          {translate('overview-sort')}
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
        <Label htmlFor={`${id}-group`}>
          {translate('overview-group-by')}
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
      <p ref={countLine} tabIndex={-1} role="status" className="max-w-reading text-sm wrap-anywhere text-muted-foreground">
        {names.length === 0
          ? translate('overview-count', { total: rows.length })
          : translate('overview-count-filtered', { shown: shown.length, total: rows.length, filters: names.join(', ') })}
      </p>
      {shown.length > 0 ? (
        <OverviewList gathering={gathering} rows={shown} sections={sections} grouping={grouping} />
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="max-w-reading wrap-anywhere">{emptyMessage(translate, sections, criteria)}</p>
          <Button variant="outline" onClick={() => setCriteria(noFilter)}>
            {translate('overview-reset')}
          </Button>
        </div>
      )}
      <DownloadOverview key={gathering.id} gatheringId={gathering.id} />
    </div>
  )
}
