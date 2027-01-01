import { type QueryKey, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import {
  getGetGatheringQueryKey,
  getListGatheringsQueryKey,
  getListGatheringsQueryOptions,
  getListLineUpAtQueryOptions,
  getListProjectsQueryKey,
  getListSectionsQueryOptions,
  getOverviewQueryOptions,
  getReadSettingsQueryOptions,
  useGetGathering,
} from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, gatheringStep } from '@/app/steps'
import { DayStrip } from '@/components/DayStrip'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { shownLongEnough } from '@/hooks/actionStore'
import { settingsUntilFailure } from '@/hooks/useInstanceTimeZone'
import { placesWithMonth } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dayOf, hasTimes } from '@/lib/dayOrTime'
import { loadPage } from '@/lib/loadPage'
import { availableData, isGone, loadedData, queriesAbovePage } from '@/lib/source'
import { type GatheringLoad, loadGathering } from '../-components/loadGathering'
import { DeleteGathering } from './-components/DeleteGathering'
import { dropFromList } from './-components/dropFromList'
import { GatheringSkeleton } from './-components/GatheringSkeleton'
import { HeadLines } from './-components/HeadLines'
import { InvitationActions } from './-components/InvitationActions'
import { NeighbourLinks } from './-components/NeighbourLinks'
import { offersEdit } from './-components/optionalLines'
import { Overview } from './-components/Overview'
import { showsResponses } from './-components/showsResponses'
import { useInvitationQueries } from './-components/useInvitationQueries'

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/')({
  staticData: { steps: [destinationSteps.gatherings, gatheringStep] },
  loader: (load) => loadGatheringPage(load),
  remountDeps: ({ params }) => params,
  pendingComponent: GatheringSkeleton,
  component: GatheringPage,
})

function loadGatheringPage(load: GatheringLoad) {
  const { queryClient } = load.context
  const id = Number(load.params.gatheringId)
  const critical = loadGathering(load)
  const overview = queryClient.query(getOverviewQueryOptions(id))
  const lineUp = queryClient.query(getListLineUpAtQueryOptions(id))
  const sections = queryClient.query(getListSectionsQueryOptions())
  const gatherings = queryClient.query(getListGatheringsQueryOptions())
  const settings = queryClient.query(getReadSettingsQueryOptions({ query: settingsUntilFailure }))

  function waitsFor(gathering: Gathering | undefined): Promise<unknown>[] {
    if (!gathering) return []
    const open = !gathering.cancelled && !gathering.ended
    const inProject = gathering.projectIds.length > 0
    return [overview, gatherings, ...(open && inProject ? [lineUp, sections] : []), ...(hasTimes(gathering) ? [settings] : [])]
  }

  return loadPage({ critical, secondary: [overview, lineUp, sections, gatherings, settings], waitsFor })
}

/** The organizer's view of one gathering. It opens on the page colour with the links to the previous and the next gathering, the place, the title with the action to edit it, the day strip, the projects of the gathering, the deadline and the description. */
function GatheringPage() {
  const translate = useTranslate()
  const [retriedAbove, setRetriedAbove] = useState(false)
  const { locale } = useLocale()
  const { gatheringId } = Route.useParams()
  const [deletedId, setDeletedId] = useState<number>()
  const id = Number(gatheringId)
  const deleted = id === deletedId
  const gathering = useGetGathering(id, { query: { enabled: !deleted } })
  const { overview, besidesOverview } = useInvitationQueries(id, availableData(gathering), deleted)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  if ([gathering, overview, ...besidesOverview].some(isGone)) return <NotFound data="gathering" />
  const data = loadedData(gathering)
  if (!data) return null
  const { title, start, end, cancelled } = data
  const responsesShow = showsResponses(availableData(overview))
  const above = queriesAbovePage(responsesShow ? [gathering] : [gathering, overview], responsesShow ? [[overview], besidesOverview] : [besidesOverview], retriedAbove)
  const warnedAbove = above.length > 0
  const [firstDay, lastDay] = [dayOf(start), dayOf(end)]

  return (
    <>
      <LastState queries={above} areas={['overview-answered', 'invitations-heading']} onRetryChange={setRetriedAbove} />
      <div className="flex min-w-0 flex-col gap-3">
        <NeighbourLinks gatheringId={data.id} deleted={deleted} />
        <p data-part="place" className="font-heading font-medium text-muted-foreground italic">{placesWithMonth(data, firstDay, locale, translate)}</p>
        <div data-part="title">
          <PageTitle
            title={title}
            action={
              offersEdit(data) && (
                <Button asChild variant="outline" data-part="edit">
                  <Link to="/gatherings/$gatheringId/edit" params={{ gatheringId }}>
                    {translate('gathering-edit')}
                  </Link>
                </Button>
              )
            }
          />
        </div>
        <DayStrip data-part="days" firstDay={firstDay} lastDay={lastDay} cancelled={cancelled} />
        <HeadLines gathering={data} />
      </div>
      <Overview key={`overview-${data.id}`} gathering={data} deleted={deleted} warnedAbove={warnedAbove} />
      <InvitationActions key={`invitations-${data.id}`} gathering={data} deleted={deleted} warnedAbove={warnedAbove} />
      <DeleteGathering
        key={data.id}
        gathering={data}
        deleted={deleted}
        onDeleted={async () => {
          const path = getGetGatheringQueryKey(data.id)[0]
          const ofGathering = ({ queryKey }: { queryKey: QueryKey }) => String(queryKey[0]) === path || String(queryKey[0]).startsWith(`${path}/`)
          setDeletedId(data.id)
          await queryClient.cancelQueries({ predicate: ofGathering })
          await shownLongEnough()
          await queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith(getListProjectsQueryKey()[0]) })
          await dropFromList(queryClient, data.id)
          await navigate({ to: '/gatherings', state: { deleted: title }, replace: true })
          void queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
          queryClient.removeQueries({ predicate: ofGathering })
        }}
      />
    </>
  )
}
