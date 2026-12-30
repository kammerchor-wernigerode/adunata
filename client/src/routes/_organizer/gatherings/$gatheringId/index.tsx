import { type QueryKey, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import {
  getGetGatheringQueryKey,
  getListGatheringsQueryKey,
  getListGatheringsQueryOptions,
  getListInvitationsQueryOptions,
  getListLineUpAtQueryOptions,
  getListMembersQueryOptions,
  getListProjectsQueryKey,
  getListSectionsQueryOptions,
  getOverviewQueryOptions,
  getReadSettingsQueryOptions,
  useGetGathering,
  useOverview,
} from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, gatheringStep } from '@/app/steps'
import { DayStrip } from '@/components/DayStrip'
import { GatheringTimes } from '@/components/GatheringTimes'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { shownLongEnough } from '@/hooks/actionStore'
import { settingsUntilFailure } from '@/hooks/useInstanceTimeZone'
import { formatDay } from '@/l10n/dates'
import { joinPlaces } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dayOf, hasTimes } from '@/lib/dayOrTime'
import { loadPage } from '@/lib/loadPage'
import { availableData, isGone, loadedData, queriesAbovePage } from '@/lib/source'
import { type GatheringLoad, loadGathering } from '../-components/loadGathering'
import { DeleteGathering } from './-components/DeleteGathering'
import { dropFromList } from './-components/dropFromList'
import { GatheringSkeleton } from './-components/GatheringSkeleton'
import { InvitationActions } from './-components/InvitationActions'
import { NeighbourLinks } from './-components/NeighbourLinks'
import { Overview } from './-components/Overview'
import { PartOfProjects } from './-components/PartOfProjects'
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
  const invitations = queryClient.query(getListInvitationsQueryOptions(id))
  const members = queryClient.query(getListMembersQueryOptions())
  const lineUp = queryClient.query(getListLineUpAtQueryOptions(id))
  const sections = queryClient.query(getListSectionsQueryOptions())
  const gatherings = queryClient.query(getListGatheringsQueryOptions())
  const settings = queryClient.query(getReadSettingsQueryOptions({ query: settingsUntilFailure }))

  function waitsFor(gathering: Gathering | undefined): Promise<unknown>[] {
    if (!gathering) return []
    const open = !gathering.cancelled && !gathering.ended
    const ofInvitations = gathering.projectIds.length > 0 ? [invitations, lineUp, sections] : [invitations, members]
    return [overview, gatherings, ...(open ? ofInvitations : []), ...(hasTimes(gathering) ? [settings] : [])]
  }

  return loadPage({ critical, secondary: [overview, invitations, members, lineUp, sections, gatherings, settings], waitsFor })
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
  const overview = useOverview(id, { query: { enabled: !deleted } })
  const { needed } = useInvitationQueries(id, availableData(gathering), deleted)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  if ([gathering, overview, ...needed].some(isGone)) return <NotFound data="gathering" />
  const data = loadedData(gathering)
  if (!data) return null
  const { title, start, end, places, description, cancelled, ended, lastDayToAnswer, deadlinePassed } = data
  const responsesShow = showsResponses(availableData(overview))
  const above = queriesAbovePage(responsesShow ? [gathering] : [gathering, overview], responsesShow ? [[overview], needed] : [needed], retriedAbove)
  const warnedAbove = above.length > 0
  const [firstDay, lastDay] = [dayOf(start), dayOf(end)]

  return (
    <>
      <LastState queries={above} areas={['overview-answered', 'invitations-heading']} onRetryChange={setRetriedAbove} />
      <div className="flex min-w-0 flex-col gap-3">
        <NeighbourLinks gatheringId={data.id} deleted={deleted} />
        <p className="font-heading font-medium text-muted-foreground italic">
          {places.length > 0 && `${joinPlaces(places, locale)}, `}
          {formatDay(firstDay, locale, { month: 'long', year: 'numeric' })}
        </p>
        <PageTitle
          title={title}
          action={
            !ended &&
            !cancelled && (
              <Button asChild variant="outline">
                <Link to="/gatherings/$gatheringId/edit" params={{ gatheringId }}>
                  {translate('gathering-edit')}
                </Link>
              </Button>
            )
          }
        />
        <DayStrip firstDay={firstDay} lastDay={lastDay} cancelled={cancelled} />
        <GatheringTimes gathering={data} className={cancelled ? 'text-muted-foreground' : undefined} />
        <PartOfProjects projects={data.projects} />
        {cancelled && (
          <p id="gathering-cancelled" tabIndex={-1} className="font-semibold">
            {translate('gathering-cancelled')}
          </p>
        )}
        {ended && <p className="font-semibold">{translate('gathering-ended')}</p>}
        {lastDayToAnswer && (
          <p className="text-muted-foreground">
            {translate(deadlinePassed ? 'gathering-deadline-passed' : 'gathering-deadline-ahead', {
              day: formatDay(lastDayToAnswer, locale),
            })}
          </p>
        )}
        {description && <p className="max-w-reading wrap-anywhere whitespace-pre-line">{description}</p>}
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
