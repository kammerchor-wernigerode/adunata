import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useRouterState } from '@tanstack/react-router'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import {
  getCurrentSessionQueryKey,
  getListMembersQueryOptions,
  getListSectionsQueryKey,
  getListSectionsQueryOptions,
  moveSection,
  useListMembers,
  useListSections,
} from '@/api/generated/api'
import type { Direction, Section as EnsembleSection } from '@/api/generated/model'
import { destinationSteps, sectionsStep } from '@/app/steps'
import { ListSection } from '@/components/ListSection'
import { LoadFailed } from '@/components/LoadFailed'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { type Message, useTranslate } from '@/l10n/translate'
import { dataOf, failedToLoad } from '@/lib/dataOf'
import { countMembers } from '@/roster/sectionFilter'
import { orFallback } from '@/lib/succeeded'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { resultRendered } from '@/lib/resultRendered'
import { messageOfAnswer, noAnswer } from '@/lib/refusal'

export const Route = createFileRoute('/_organizer/settings/sections/')({
  staticData: { steps: [destinationSteps.settings, sectionsStep] },
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.prefetchQuery(getListSectionsQueryOptions()), queryClient.prefetchQuery(getListMembersQueryOptions())]),
  component: SectionListPage,
})

function SectionListPage() {
  const id = useId()
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const saved = useRouterState({ select: (state) => state.location.state.saved })
  const deleted = useRouterState({ select: (state) => state.location.state.deleted })
  const deletedMembers = useRouterState({ select: (state) => state.location.state.deletedMembers })
  const sections = useListSections()
  const members = useListMembers()
  const [moved, setMoved] = useState<Message>()
  const [failure, setFailure] = useState<Message>()
  const moving = useRef(false)
  const focusAfterMove = useRef<string>(undefined)

  const sectionList = failedToLoad(sections) ? undefined : dataOf(sections.data)
  const failed = failedToLoad(sections) || (failedToLoad(members) && sectionList !== undefined && sectionList.length > 0)
  const memberList = failedToLoad(members) ? undefined : dataOf(members.data)
  const list = memberList && sectionList
  const unassigned = memberList ? countMembers(memberList, 'none') : 0

  useEffect(() => {
    if (!focusAfterMove.current) return
    document.getElementById(focusAfterMove.current)?.focus()
    focusAfterMove.current = undefined
  })

  function buttonId(section: EnsembleSection, direction: Direction) {
    return `${id}-${section.id}-${direction}`
  }

  function retry() {
    return Promise.all([failedToLoad(sections) && sections.refetch(), failedToLoad(members) && members.refetch()])
  }

  async function shift(section: EnsembleSection, direction: Direction) {
    if (moving.current) return
    moving.current = true
    setFailure(undefined)
    const result = await orFallback(() => moveSection(section.id, { direction }), undefined)
    moving.current = false
    if (result?.status !== 200) {
      setFailure(result ? messageOfAnswer(result, { gone: 'error-section-deleted' }) : noAnswer)
      void queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey() })
      await queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() })
      await resultRendered()
      const title = document.getElementById(`${id}-title`)
      if (title && !document.getElementById(buttonId(section, direction)) && focusRestsOn(title)) title.focus()
      return
    }
    const order = result.data
    const place = order.findIndex((candidate) => candidate.id === section.id)
    const blocked = direction === 'up' ? place === 0 : place === order.length - 1
    const other = direction === 'up' ? 'down' : 'up'
    focusAfterMove.current = buttonId(section, blocked ? other : direction)
    setMoved({ id: 'sections-moved', args: { name: section.name, place: place + 1, total: order.length } })
    await queryClient.cancelQueries({ queryKey: getListSectionsQueryKey() })
    queryClient.setQueryData(getListSectionsQueryKey(), result)
  }

  const add = (
    <Button asChild>
      <Link to="/settings/sections/new">{translate('sections-add')}</Link>
    </Button>
  )

  return (
    <>
      <PageTitle id={`${id}-title`} title={translate('sections-title')} action={sectionList && sectionList.length > 0 ? add : undefined} />
      <p className="-mt-2 max-w-reading text-muted-foreground">{translate('sections-hint')}</p>
      {saved && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus>
          {translate('sections-saved', { name: saved })}
        </Alert>
      )}
      {deleted && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus>
          {translate('sections-deleted', { name: deleted, count: deletedMembers ?? 0 })}
        </Alert>
      )}
      <p role="status" className="sr-only">
        {moved && translate(moved.id, moved.args)}
      </p>
      <div role="alert" className="empty:hidden">
        {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
      </div>
      {failed && <LoadFailed retry={retry} focusAfterwards={`${id}-title`} />}
      {sectionList && sectionList.length === 0 && (
        <Section aria-labelledby={`${id}-empty`} className="flex flex-col items-start gap-3">
          <h2 id={`${id}-empty`} className="font-heading text-lg">
            {translate('sections-empty-title')}
          </h2>
          <p className="max-w-reading">{translate('sections-empty-text')}</p>
          <p className="max-w-reading">{translate('sections-empty-staffing')}</p>
          {add}
        </Section>
      )}
      {list && list.length > 0 && (
        <ListSection className="overflow-hidden">
          <ul className="divide-y divide-border">
            {list.map((section, index) => (
              <li
                key={section.id}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-1 gap-y-1 px-4 py-1.5 @columns/list:grid-cols-[minmax(12rem,20rem)_minmax(0,1fr)_auto_auto] @columns/list:gap-x-3"
              >
                <Link
                  to="/settings/sections/$sectionId"
                  params={{ sectionId: String(section.id) }}
                  className="col-start-1 row-start-1 min-w-0 font-medium wrap-anywhere"
                >
                  {section.name}
                </Link>
                <span className="col-start-1 row-start-2 text-sm text-muted-foreground @columns/list:col-start-2 @columns/list:row-start-1">
                  {translate('sections-member-count', { count: countMembers(memberList, `${section.id}`) })}
                </span>
                <Button
                  id={buttonId(section, 'up')}
                  variant="ghost"
                  size="icon"
                  className="col-start-2 row-span-2 row-start-1 text-muted-foreground @columns/list:col-start-3 @columns/list:row-span-1"
                  aria-label={translate('sections-move-up', { name: section.name })}
                  disabled={index === 0}
                  onClick={() => void shift(section, 'up')}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  id={buttonId(section, 'down')}
                  variant="ghost"
                  size="icon"
                  className="col-start-3 row-span-2 row-start-1 text-muted-foreground @columns/list:col-start-4 @columns/list:row-span-1"
                  aria-label={translate('sections-move-down', { name: section.name })}
                  disabled={index === list.length - 1}
                  onClick={() => void shift(section, 'down')}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        </ListSection>
      )}
      {list && list.length > 0 && unassigned > 0 && (
        <p className="max-w-reading">
          {translate('sections-unassigned', { count: unassigned })}{' '}
          <Link to="/members" search={{ sections: 'none' }}>
            {translate('sections-unassigned-show')}
          </Link>
        </p>
      )}
    </>
  )
}
