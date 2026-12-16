import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { getGetGatheringQueryKey, getListGatheringsQueryKey, getListProjectsQueryKey, useGetGathering } from '@/api/generated/api'
import { DayStrip } from '@/components/DayStrip'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { formatDay } from '@/l10n/dates'
import { joinPlaces } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'
import { DeleteGathering } from './-components/DeleteGathering'
import { InvitationActions } from './-components/InvitationActions'
import { Overview } from './-components/Overview'
import { PartOfProjects } from './-components/PartOfProjects'

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/')({ component: GatheringPage })

/** The organizer's view of one gathering. It opens on the page colour with the place, the title with the action to edit it, the day strip, the projects of the gathering, the deadline and the description. */
function GatheringPage() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const { gatheringId } = Route.useParams()
  const gathering = useGetGathering(Number(gatheringId))
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [deletingId, setDeletingId] = useState<number>()
  const data = dataOf(gathering.data)
  if (deletingId !== undefined && deletingId !== data?.id) setDeletingId(undefined)
  if (!data) return null
  const { title, firstDay, lastDay, places, description, cancelled, ended, lastDayToAnswer, deadlinePassed } = data

  return (
    <>
      <div className="flex min-w-0 flex-col gap-3">
        <p className="font-heading font-medium text-muted-foreground italic">
          {joinPlaces(places, locale)}, {formatDay(firstDay, locale, { month: 'long', year: 'numeric' })}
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
        <PartOfProjects projects={data.projects} />
        {cancelled && <p className="font-semibold">{translate('gathering-cancelled')}</p>}
        {ended && <p className="font-semibold">{translate('gathering-ended')}</p>}
        {lastDayToAnswer && (
          <p className="text-muted-foreground">
            {translate(deadlinePassed ? 'gathering-deadline-passed' : 'gathering-deadline-ahead', {
              day: formatDay(lastDayToAnswer, locale),
            })}
          </p>
        )}
        {description && <p className="max-w-reading whitespace-pre-line">{description}</p>}
      </div>
      <fieldset disabled={deletingId === data.id} data-slot="sections" className="contents">
        <Overview gathering={data} />
        <InvitationActions gathering={data} />
      </fieldset>
      <DeleteGathering
        key={data.id}
        gathering={data}
        onCountdown={(running) => setDeletingId((current) => (running ? data.id : current === data.id ? undefined : current))}
        onDeleted={async () => {
          const path = getGetGatheringQueryKey(data.id)[0]
          await queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
          await queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith(getListProjectsQueryKey()[0]) })
          await navigate({ to: '/gatherings', state: { deleted: title }, replace: true })
          queryClient.removeQueries({ predicate: ({ queryKey }) => String(queryKey[0]) === path || String(queryKey[0]).startsWith(`${path}/`) })
        }}
      />
    </>
  )
}
