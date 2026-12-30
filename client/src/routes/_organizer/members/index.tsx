import { createFileRoute, Link, type ParsedLocation, type RouterEvents, useRouter, useRouterState } from '@tanstack/react-router'
import { Check, Copy } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  getListMembersQueryKey,
  getListMembersQueryOptions,
  getListOrganizersQueryKey,
  getListOrganizersQueryOptions,
  getListSectionsQueryOptions,
  useListMembers,
  useListOrganizers,
  useListSections,
} from '@/api/generated/api'
import type { Member } from '@/api/generated/model'
import { ListSection } from '@/components/ListSection'
import { LastState } from '@/components/LastState'
import { LoadFailed } from '@/components/LoadFailed'
import { NoMatch } from '@/components/NoMatch'
import { PageTitle } from '@/components/PageTitle'
import { Paging } from '@/components/Paging'
import { SearchField } from '@/components/SearchField'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { RadioGroup } from '@/components/ui/radio-group'
import { chipOnPage, RadioGroupChip } from '@/components/ui/radio-group-chip'
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useTranslate } from '@/l10n/translate'
import { resultRendered } from '@/lib/resultRendered'
import { loadAgain, loadedData, outOfDate } from '@/lib/source'
import { changeMemberList, sectionsSearch, type StatusFilter, useMemberList } from '@/roster/memberListStore'
import { noMemberMatches } from '@/roster/noMemberMatches'
import { chosenSections, inSection, type SectionFilter } from '@/roster/sectionFilter'
import { SectionFilters } from './-components/SectionFilters'

function sectionsInSearch({ sections }: Record<string, unknown>): { sections?: string } {
  if (typeof sections !== 'string' && typeof sections !== 'number') return {}
  const known = String(sections).split(',').filter((section) => /^(\d+|none)$/.test(section))
  return known.length > 0 ? { sections: known.join(',') } : {}
}

/** The chip navigation chosen until its load starts, and the load the page heard start until it resolves, another load supersedes it or the page unmounts. A chip load skips the reload unless it supersedes a load of the member list that reloads. An object, because the router splits the page into a chunk of its own, which cannot assign a binding it imports. */
const chipNavigation: { chosen?: boolean; load?: { event: RouterEvents['onBeforeLoad']; skips: boolean } } = {}

function startLoad(event: RouterEvents['onBeforeLoad']) {
  const superseded = chipNavigation.load
  const supersedesReload = superseded !== undefined && !superseded.skips && superseded.event.toLocation.pathname === '/members'
  chipNavigation.load = { event, skips: chipNavigation.chosen === true && !supersedesReload }
  chipNavigation.chosen = undefined
}

function endLoad() {
  chipNavigation.load = undefined
}

function dropChipNavigation() {
  chipNavigation.chosen = undefined
  chipNavigation.load = undefined
}

/** The address the member list shows: the pending one while it stays on the member list, the last of those while another page loads. */
function useMemberListAddress(): ParsedLocation {
  const location = useRouterState({ select: (state) => state.location })
  const [lastOnList, setLastOnList] = useState(location)
  const onList = location.pathname === '/members'
  if (onList && lastOnList !== location) setLastOnList(location)
  return onList ? location : lastOnList
}

export const Route = createFileRoute('/_organizer/members/')({
  loader: ({ cause, context: { queryClient } }) => {
    const sections = queryClient.prefetchQuery(getListSectionsQueryOptions())
    if (cause === 'stay') {
      void queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() })
      void queryClient.invalidateQueries({ queryKey: getListOrganizersQueryKey() })
      return undefined
    }
    return Promise.all([queryClient.prefetchQuery(getListMembersQueryOptions()), queryClient.prefetchQuery(getListOrganizersQueryOptions()), sections])
  },
  shouldReload: ({ cause }) => cause === 'enter' || (cause === 'stay' && !chipNavigation.load?.skips),
  validateSearch: sectionsInSearch,
  component: MemberListPage,
})

const pageSize = 25
const searchPause = 500

function matches(member: Member, search: string, filter: StatusFilter, sections: SectionFilter[]): boolean {
  const needle = search.trim().toLocaleLowerCase()
  const text = `${member.firstName} ${member.lastName} ${member.mail}`.toLocaleLowerCase()
  const status = filter === 'all' || (filter === 'active') === member.active
  const sectioned = sections.length === 0 || sections.some((section) => inSection(member, section))
  return status && sectioned && text.includes(needle)
}

function changeSearch(search: string) {
  changeMemberList({ search, page: 1 })
}

function changeFilter(filter: StatusFilter) {
  changeMemberList({ filter, page: 1 })
}

function MemberListPage() {
  const failedToLoad = useFailedToLoad()
  const titleId = useId()
  const translate = useTranslate()
  const { search, filter, page: keptPage, sections: keptSections, sectionsOfPage } = useMemberList()
  const count = useRef<HTMLParagraphElement>(null)
  const address = useMemberListAddress()
  const deleted = address.state.deleted
  const router = useRouter()
  const routerIdle = useRouterState({ select: (state) => state.status === 'idle' })
  const navigate = Route.useNavigate()
  const sectionsInAddress = sectionsInSearch(address.search).sections
  const members = useListMembers()
  const organizers = useListOrganizers()
  const sections = useListSections()
  const { copiedKey, failed: copyFailed, copy } = useCopyToClipboard()

  useEffect(() => {
    const unsubscribeStart = router.subscribe('onBeforeLoad', startLoad)
    const unsubscribeEnd = router.subscribe('onResolved', endLoad)
    return () => {
      unsubscribeStart()
      unsubscribeEnd()
      dropChipNavigation()
    }
  }, [router])

  const failed = failedToLoad(members) || failedToLoad(organizers) || failedToLoad(sections)
  const organizerIds = failed ? undefined : loadedData(organizers)
  const list = organizerIds && loadedData(members)
  const sectionList = (failed ? undefined : loadedData(sections)) ?? []
  const sectionNames = new Map(sectionList.map((section) => [section.id, section.name]))
  const chosen = chosenSections(sectionsInAddress, sectionList, list ?? [])
  const loaded = list !== undefined && loadedData(sections) !== undefined
  const resting = routerIdle && !members.isFetching && !sections.isFetching && outOfDate([members, sections]).length === 0
  const sectionsToKeep = loaded ? chosen.join(',') : sectionsInAddress
  const chosenForPage = chosenSections(sectionsOfPage, sectionList, list ?? [])
  const chipsChanged = loaded && chosen.toSorted().join(',') !== chosenForPage.toSorted().join(',')
  const filtered = filter !== 'all' || chosen.length > 0
  const narrowed = search.trim() !== '' || filtered
  const found = list?.filter((member) => matches(member, search, filter, chosen)) ?? []
  const pages = Math.max(1, Math.ceil(found.length / pageSize))
  const page = chipsChanged ? 1 : Math.min(keptPage, pages)
  const first = (page - 1) * pageSize
  const shown = found.slice(first, first + pageSize)
  const range =
    found.length > 0
      ? translate('members-range', { first: first + 1, last: first + shown.length, total: found.length, filter })
      : ''
  const [announced, setAnnounced] = useState(range)
  const previousSearch = useRef(search)

  useEffect(() => {
    const searchChanged = search !== previousSearch.current
    previousSearch.current = search
    if (!searchChanged) {
      setAnnounced(range)
      return undefined
    }
    const timer = setTimeout(() => setAnnounced(range), searchPause)
    return () => clearTimeout(timer)
  }, [range, search])

  useEffect(() => {
    if (keptSections !== sectionsToKeep) changeMemberList({ sections: sectionsToKeep })
    if (loaded && (sectionsOfPage !== sectionsToKeep || keptPage !== page)) changeMemberList({ sectionsOfPage: sectionsToKeep, page })
  })

  useEffect(() => {
    const values = sectionsInAddress?.split(',') ?? []
    if (!loaded || !resting || !values.includes('none') || chosen.includes('none')) return
    void replaceSections(values.filter((value) => value !== 'none').join(','))
  })

  function replaceSections(next: string) {
    chipNavigation.chosen = true
    return navigate({ search: sectionsSearch(next), replace: true, state: true, resetScroll: false })
  }

  function changeSections(next: SectionFilter[]) {
    const navigated = replaceSections(next.join(','))
    changeMemberList({ page: 1 })
    return navigated
  }

  async function reset() {
    flushSync(() => changeMemberList({ search: '', filter: 'all', page: 1 }))
    if (sectionsInAddress !== undefined) await changeSections([])
    await resultRendered()
    count.current?.focus()
  }

  function turn(next: number) {
    changeMemberList({ page: next })
    window.scrollTo(0, 0)
    count.current?.focus()
  }

  return (
    <>
      <LastState queries={failed ? [] : [members, organizers, sections]} />
      <PageTitle
        id={titleId}
        title={translate('members-title')}
        action={
          <Button asChild>
            <Link to="/members/new">{translate('members-add')}</Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-3">
        <SearchField label={translate('members-search')} value={search} onChange={changeSearch} className="*:data-[slot=input]:bg-background" />
        <RadioGroup
          variant="chip"
          value={filter}
          onValueChange={(value) => changeFilter(value as StatusFilter)}
          aria-label={translate('members-filter')}
        >
          {(['all', 'active', 'inactive'] as const).map((option) => (
            <RadioGroupChip key={option} value={option} className={chipOnPage}>
              {translate(`members-filter-${option}`)}
            </RadioGroupChip>
          ))}
        </RadioGroup>
        {list && sectionList.length > 0 && <SectionFilters members={list} sections={sectionList} chosen={chosen} onChange={(next) => void changeSections(next)} />}
        {deleted && (
          <Alert variant="success" tabIndex={-1} data-arrival-focus>
            {translate('members-deleted', { name: deleted })}
          </Alert>
        )}
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <p ref={count} tabIndex={-1} className="text-muted-foreground">
            {range}
          </p>
          <p role="status" className="sr-only">
            {announced}
          </p>
          <p role="status">
            {copiedKey !== undefined ? translate('members-mail-copied') : copyFailed ? translate('members-copy-failed') : ''}
          </p>
        </div>
      </div>
      {failed && <LoadFailed retry={() => loadAgain([members, organizers, sections])} focusAfterwards={titleId} />}
      {list && found.length === 0 && narrowed && <NoMatch message={noMemberMatches(translate, search, filtered)} onReset={() => void reset()} />}
      {list && found.length === 0 && !narrowed && <p className="text-muted-foreground">{translate('members-empty')}</p>}
      {shown.length > 0 && (
        <ListSection className="overflow-hidden">
          <ul className="divide-y divide-border">
            {shown.map((member) => (
              <li
                key={member.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2.5 @columns/list:grid-cols-[minmax(12rem,20rem)_minmax(6rem,11rem)_minmax(12rem,1fr)_auto]"
              >
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <Link to="/members/$memberId" params={{ memberId: String(member.id) }} className="font-medium break-words">
                    {member.firstName} {member.lastName}
                  </Link>
                  {!member.active && (
                    <Badge variant="outline" className="border-dashed text-muted-foreground">
                      {translate('member-inactive')}
                    </Badge>
                  )}
                  {organizerIds?.includes(member.id) && <Badge variant="outline">{translate('member-organizer')}</Badge>}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="row-span-2 text-muted-foreground @columns/list:col-start-4 @columns/list:row-span-1 @columns/list:row-start-1"
                  aria-label={
                    copiedKey === member.id
                      ? translate('members-mail-copied-of', { name: `${member.firstName} ${member.lastName}` })
                      : translate('members-copy-mail', { name: `${member.firstName} ${member.lastName}` })
                  }
                  onClick={() => copy(member.id, member.mail)}
                >
                  {copiedKey === member.id ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                </Button>
                <span className="flex min-w-0 flex-wrap gap-x-3 text-sm text-muted-foreground @columns/list:contents">
                  <span className="min-w-0 break-words @max-columns/list:empty:hidden">{sectionNames.get(member.sectionId ?? 0)}</span>
                  <span className="min-w-0 break-words">{member.mail}</span>
                </span>
              </li>
            ))}
          </ul>
        </ListSection>
      )}
      <Paging page={page} pages={pages} onTurn={turn} />
    </>
  )
}
