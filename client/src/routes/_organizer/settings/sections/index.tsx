import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useRouterState } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState } from 'react'
import {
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
import { LastState } from '@/components/LastState'
import { LoadFailed } from '@/components/LoadFailed'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyTitle } from '@/components/ui/empty'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { type Message, useTranslate } from '@/l10n/translate'
import { loadAgain, loadedData } from '@/lib/source'
import { countMembers } from '@/roster/sectionFilter'
import { orFallback } from '@/lib/succeeded'
import { shownLongEnough } from '@/hooks/actionStore'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { resultRendered } from '@/lib/resultRendered'
import { messageOfAnswer, noAnswer } from '@/lib/refusal'
import { SectionRow } from './-components/SectionRow'

export const Route = createFileRoute('/_organizer/settings/sections/')({
  staticData: { steps: [destinationSteps.settings, sectionsStep] },
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.prefetchQuery(getListSectionsQueryOptions()), queryClient.prefetchQuery(getListMembersQueryOptions())]),
  component: SectionListPage,
})

function SectionListPage() {
  const failedToLoad = useFailedToLoad()
  const id = useId()
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const saved = useRouterState({ select: (state) => state.location.state.saved })
  const deleted = useRouterState({ select: (state) => state.location.state.deleted })
  const deletedMembers = useRouterState({ select: (state) => state.location.state.deletedMembers })
  const sections = useListSections()
  const members = useListMembers()
  const [moved, setMoved] = useState<Message>()
  const { action, pending, failure, submit } = useSubmission({ fallbackId: `${id}-title` })
  const focusAfterMove = useRef<string>(undefined)

  const sectionList = failedToLoad(sections) ? undefined : loadedData(sections)
  const failed = failedToLoad(sections) || (failedToLoad(members) && sectionList !== undefined && sectionList.length > 0)
  const memberList = failedToLoad(members) ? undefined : loadedData(members)
  const list = memberList && sectionList
  const shownQueries = sectionList?.length ? [sections, members] : [sections]
  const unassigned = memberList ? countMembers(memberList, 'none') : 0

  useEffect(() => {
    if (pending || !focusAfterMove.current) return
    document.getElementById(focusAfterMove.current)?.focus()
    focusAfterMove.current = undefined
  })

  function buttonId(section: EnsembleSection, direction: Direction) {
    return `${id}-${section.id}-${direction}`
  }

  async function shift(section: EnsembleSection, direction: Direction): Promise<Outcome> {
    const result = await orFallback(() => moveSection(section.id, { direction }), undefined)
    if (result?.status !== 200) {
      void reloadAfterFailure(buttonId(section, direction))
      return result ? messageOfAnswer(result, { gone: 'error-section-deleted' }) : noAnswer
    }
    const order = result.data
    const place = order.findIndex((candidate) => candidate.id === section.id)
    const blocked = direction === 'up' ? place === 0 : place === order.length - 1
    const other = direction === 'up' ? 'down' : 'up'
    await queryClient.cancelQueries({ queryKey: getListSectionsQueryKey() })
    await shownLongEnough()
    focusAfterMove.current = buttonId(section, blocked ? other : direction)
    setMoved({ id: 'sections-moved', args: { name: section.name, place: place + 1, total: order.length } })
    queryClient.setQueryData(getListSectionsQueryKey(), result)
    return true
  }

  async function reloadAfterFailure(pressedId: string) {
    await queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() })
    await resultRendered()
    const title = document.getElementById(`${id}-title`)
    if (title && !document.getElementById(pressedId) && focusRestsOn(title)) title.focus()
  }

  const add = (
    <Button asChild>
      <Link to="/settings/sections/new">{translate('sections-add')}</Link>
    </Button>
  )

  return (
    <>
      <LastState queries={failed ? [] : shownQueries} />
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
      {failed && <LoadFailed retry={() => loadAgain([sections, members])} focusAfterwards={`${id}-title`} />}
      {sectionList && sectionList.length === 0 && (
        <Section aria-labelledby={`${id}-empty`}>
          <Empty>
            <EmptyTitle id={`${id}-empty`}>{translate('sections-empty-title')}</EmptyTitle>
            <EmptyDescription>{translate('sections-empty-text')}</EmptyDescription>
            {add}
          </Empty>
        </Section>
      )}
      {list && list.length > 0 && (
        <ListSection className="overflow-hidden">
          <ul className="divide-y divide-border">
            {list.map((section, index) => (
              <SectionRow
                key={section.id}
                section={section}
                memberCount={countMembers(memberList, `${section.id}`)}
                first={index === 0}
                last={index === list.length - 1}
                buttonId={(direction) => buttonId(section, direction)}
                action={action}
                onMove={(direction) => void submit(() => shift(section, direction), buttonId(section, direction))}
              />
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
