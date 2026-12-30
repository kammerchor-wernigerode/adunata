import { Link } from '@tanstack/react-router'
import { ChevronDownIcon, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useListAsked, useListLineUp, useListProjectGatherings, useListSections } from '@/api/generated/api'
import { Area } from '@/components/Area'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useTranslate } from '@/l10n/translate'
import { isAreaOutOfDate, loadedData } from '@/lib/source'
import { takesResponses } from './takesResponses'

/** The section "Asked" of the page of a project: the asked members behind a trigger with their count. Folded until the line-up has loaded empty, then open until the organizer folds it, and a choice by hand wins. Open, it says that asked members receive no reminder, offers "Invite again" while an asked member is active and a gathering of the project takes responses and lists the asked members with their declines, an inactive state and a failed mail. Renders nothing without an asked member, the heading with an error and a retry when the asked members cannot load. When the asked members cannot load while the line-up or the sections have no data, because they still load or the section "Line-up" shows their error, renders nothing. */
export function ProjectAsked({ projectId, warnedAbove }: { projectId: number; warnedAbove: boolean }) {
  const failedToLoad = useFailedToLoad()
  const translate = useTranslate()
  const asked = useListAsked(projectId)
  const lineUp = useListLineUp(projectId)
  const sections = useListSections()
  const projectGatherings = useListProjectGatherings(projectId)
  const [chosen, setChosen] = useState<boolean>()
  const lineUpFailed = failedToLoad(lineUp)
  const lineUpList = lineUpFailed ? undefined : loadedData(lineUp)
  if (chosen === undefined && lineUpList?.length === 0 && !lineUp.isFetching) setChosen(true)
  const sectionList = failedToLoad(sections) ? undefined : loadedData(sections)
  const failed = failedToLoad(asked)
  const area = (
    <Area
      name={translate('asked-heading')}
      source={failed ? 'failed' : 'loaded'}
      skeleton={null}
      retry={asked.refetch}
      headingId="asked-heading"
      outOfDate={!warnedAbove && isAreaOutOfDate([asked])}
    >
      {(lastState) => lastState}
    </Area>
  )
  if (failed) {
    if (!lineUpList || !sectionList) return null
    return (
      <section aria-labelledby="asked-heading" className="flex flex-col gap-4">
        <h2 id="asked-heading" tabIndex={-1}>{translate('asked-heading')}</h2>
        {area}
      </section>
    )
  }
  const members = loadedData(asked)
  const gatherings = failedToLoad(projectGatherings) ? undefined : loadedData(projectGatherings)
  if (!members || !(lineUpList || lineUpFailed) || members.length === 0) return null
  const ticked = members.filter((member) => member.active).map((member) => String(member.memberId))

  return (
    <Collapsible asChild open={chosen ?? false} onOpenChange={setChosen}>
      <section aria-labelledby="asked-heading" className="flex flex-col gap-4">
        <h2 id="asked-heading" tabIndex={-1}>
          <CollapsibleTrigger asChild>
            <Button variant="outline" className="group h-auto min-h-11 w-full justify-start px-3 py-2 text-left font-heading font-(--font-weight-title) whitespace-normal wrap-anywhere aria-expanded:bg-card">
              {translate('asked-title', { count: members.length })}
              <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
        </h2>
        {area}
        <CollapsibleContent className="flex flex-col gap-4">
          <p className="max-w-reading text-muted-foreground">{translate('asked-no-reminder')}</p>
          {ticked.length > 0 && gatherings && takesResponses(gatherings) && (
            <Button asChild variant="outline" className="h-auto min-h-11 w-fit max-w-full py-2 whitespace-normal">
              <Link to="/projects/$projectId/invite" params={{ projectId: String(projectId) }} state={{ invite: { ticked, search: '', view: 'selected' } }}>
                {translate('asked-invite-again')}
              </Link>
            </Button>
          )}
          <ul className="divide-y divide-border">
            {members.map((member) => (
              <li key={member.memberId} className="min-w-0 py-2.5 wrap-anywhere">
                <Link to="/projects/$projectId/members/$memberId" params={{ projectId: String(projectId), memberId: String(member.memberId) }} className="font-medium">
                  {member.firstName} {member.lastName}
                </Link>
                {member.declineCount > 0 && <span className="text-sm text-muted-foreground"> {translate('asked-declines', { count: member.declineCount })}</span>}
                {!member.active && <span className="text-muted-foreground"> {translate('member-inactive')}</span>}
                {member.mail === 'failed' && (
                  <span className="ml-2 inline-flex items-center gap-2">
                    <TriangleAlert data-slot="sign" aria-hidden="true" className="size-5 shrink-0 text-warning" />
                    {translate('invitation-mail-failed')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  )
}
