import { Link } from '@tanstack/react-router'
import { ChevronDownIcon, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { inviteToProject, useListAsked, useListLineUp, useListProjectGatherings, useListSections } from '@/api/generated/api'
import type { AskedMember, Project } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { Area } from '@/components/Area'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useDialogSubmission } from '@/hooks/useDialogSubmission'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { type Message, useTranslate } from '@/l10n/translate'
import { isAreaOutOfDate, loadedData } from '@/lib/source'
import { AskedChoice } from './AskedChoice'
import { MailDialog } from './MailDialog'
import { takesResponses } from './takesResponses'
import { useHandOnFocus } from './useHandOnFocus'

type ProjectAskedProps = {
  project: Project
  warnedAbove: boolean
  onSent: (notice: Message) => Promise<void>
  onFailed: () => void
}

/** The section "Asked" of the page of a project: the asked members behind a trigger with their count. Folded until the line-up has loaded empty, then open until the organizer folds it, and a choice by hand wins. Open, it says that asked members receive no reminder, offers "Invite again" while an asked member is active and a gathering of the project takes responses and lists the asked members with their declines, an inactive state and a failed mail. Without an asked member the section is gone, while an open dialog stays. Renders the heading with an error and a retry when the asked members cannot load. When the asked members cannot load while the line-up or the sections have no data, because they still load or the section "Line-up" shows their error, renders nothing. */
export function ProjectAsked({ project, warnedAbove, onSent, onFailed }: ProjectAskedProps) {
  const projectId = project.id
  const failedToLoad = useFailedToLoad()
  const translate = useTranslate()
  const asked = useListAsked(projectId)
  const lineUp = useListLineUp(projectId)
  const sections = useListSections()
  const projectGatherings = useListProjectGatherings(projectId)
  const [chosen, setChosen] = useState<boolean>()
  const dialog = useDialogSubmission(`projects/${projectId}/invite-again`)
  const handOnFocus = useHandOnFocus(dialog.triggerId)
  const [choice, setChoice] = useState<{ members: AskedMember[]; ticked: number[] }>()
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

  function ask(members: AskedMember[]) {
    setChoice({ members, ticked: members.map((member) => member.memberId) })
    dialog.onOpenChange(true)
  }

  function tick(memberId: number, on: boolean) {
    setChoice((current) => current && { ...current, ticked: current.members.map((member) => member.memberId).filter((id) => (id === memberId ? on : current.ticked.includes(id))) })
  }

  function section() {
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
    const active = members.filter((member) => member.active)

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
            {active.length > 0 && gatherings && takesResponses(gatherings) && (
              <ActionButton
                ref={handOnFocus}
                id={dialog.triggerId}
                action={dialog.triggerAction}
                runningText="running-send"
                variant="outline"
                aria-haspopup="dialog"
                className="w-fit"
                onClick={() => ask(active)}
              >
                {translate('asked-invite-again')}
              </ActionButton>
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

  return (
    <>
      {section()}
      {choice && (
        <MailDialog
          dialog={dialog}
          recipients={choice.members}
          list={<AskedChoice members={choice.members} ticked={choice.ticked} disabled={dialog.pending} onTick={tick} />}
          sendDisabled={choice.ticked.length === 0}
          texts={{
            title: { id: 'asked-invite-all-title' },
            question: { id: 'asked-invite-all-text', args: { count: choice.ticked.length, name: project.name } },
            send: { id: 'asked-invite-again' },
            sent: (count) => (count === 0 ? { id: 'asked-invited-nobody' } : { id: 'invitations-sent', args: { count } }),
          }}
          send={() => inviteToProject(projectId, { memberIds: choice.ticked })}
          onSent={onSent}
          onFailed={(status) => {
            if (status !== 401) onFailed()
          }}
        />
      )}
    </>
  )
}
