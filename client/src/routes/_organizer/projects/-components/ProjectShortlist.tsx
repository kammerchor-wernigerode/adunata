import { Link } from '@tanstack/react-router'
import { useCallback, useState } from 'react'
import { inviteFromShortlist, useListProjectGatherings, useListSections, useListShortlist } from '@/api/generated/api'
import type { Project, ShortlistedMember } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { Area } from '@/components/Area'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useDialogSubmission } from '@/hooks/useDialogSubmission'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { type Message, useTranslate } from '@/l10n/translate'
import { isAreaOutOfDate, loadedData } from '@/lib/source'
import { MailDialog, type MailTexts } from './MailDialog'
import { MembersBySection } from './MembersBySection'
import { ShortlistNames } from './ShortlistNames'
import { takesResponses } from './takesResponses'

const answersWithoutReload = new Set([201, 401, 404])

function focusButtonOrPage(buttonId: string) {
  ;(document.getElementById(buttonId) ?? document.querySelector<HTMLElement>('main h1'))?.focus()
}

type ProjectShortlistProps = {
  project: Project
  warnedAbove: boolean
  onSent: (notice: Message) => Promise<void>
  onFailed: () => void
}

export function ProjectShortlist({ project, warnedAbove, onSent, onFailed }: ProjectShortlistProps) {
  const projectId = project.id
  const failedToLoad = useFailedToLoad()
  const translate = useTranslate()
  const shortlist = useListShortlist(projectId)
  const sections = useListSections()
  const failed = failedToLoad(shortlist)
  const members = failed ? undefined : loadedData(shortlist)
  const sectionList = failedToLoad(sections) ? [] : loadedData(sections)
  const projectGatherings = useListProjectGatherings(projectId)
  const gatherings = failedToLoad(projectGatherings) ? undefined : loadedData(projectGatherings)
  const recipients = members?.filter((member) => member.active && !member.takenOffEverywhere) ?? []
  const dialog = useDialogSubmission()
  const { triggerId } = dialog
  const handOnFocus = useCallback(
    (button: HTMLButtonElement) => () => {
      if (button !== document.activeElement) return
      queueMicrotask(() => {
        if (document.activeElement === document.body) focusButtonOrPage(triggerId)
      })
    },
    [triggerId],
  )
  const [mail, setMail] = useState<{ recipients: ShortlistedMember[]; texts: MailTexts }>()

  function ask(gatheringCount: number) {
    setMail({
      recipients,
      texts: {
        title: { id: 'shortlist-invite-title' },
        question: { id: 'shortlist-invite-text', args: { count: recipients.length, name: project.name, gatherings: gatheringCount } },
        send: { id: 'shortlist-invite-send' },
        sent: (count) => ({ id: 'invitations-sent', args: { count } }),
      },
    })
    dialog.onOpenChange(true)
  }

  async function invite(invited: ShortlistedMember[]) {
    try {
      const result = await inviteFromShortlist(projectId, { memberIds: invited.map((member) => member.memberId) })
      if (!answersWithoutReload.has(result.status)) onFailed()
      return result
    } catch (error) {
      onFailed()
      throw error
    }
  }

  function sendButton() {
    if (!gatherings || recipients.length === 0) return null
    const label = translate('shortlist-invite', { count: recipients.length })
    if (takesResponses(gatherings)) {
      return (
        <ActionButton
          ref={handOnFocus}
          id={triggerId}
          action={dialog.triggerAction}
          runningText="running-send"
          variant="outline"
          aria-haspopup="dialog"
          onClick={() => ask(gatherings.upcoming.length)}
        >
          {label}
        </ActionButton>
      )
    }
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <Button
          ref={handOnFocus}
          id={triggerId}
          variant="outline"
          aria-disabled="true"
          aria-describedby="shortlist-invite-reason"
          onClick={(event) => event.preventDefault()}
          className="h-auto min-h-11 max-w-full self-start py-2 whitespace-normal aria-disabled:hover:bg-card aria-disabled:text-muted-foreground forced-colors:aria-disabled:border-[GrayText] forced-colors:aria-disabled:text-[GrayText]"
        >
          {label}
        </Button>
        <p id="shortlist-invite-reason" className="max-w-reading text-sm text-muted-foreground">
          {translate('project-invite-disabled')}
        </p>
      </div>
    )
  }

  return (
    <section aria-labelledby="shortlist-heading" className="flex flex-col gap-4">
      <h2 id="shortlist-heading" tabIndex={-1}>
        {members ? translate('shortlist-title', { count: members.length }) : translate('shortlist-heading')}
      </h2>
      <Button asChild className="h-auto min-h-11 max-w-full self-start py-2 whitespace-normal">
        <Link to="/projects/$projectId/shortlist" params={{ projectId: String(projectId) }}>
          {translate('shortlist-page-title')}
        </Link>
      </Button>
      <Area
        name={translate('shortlist-heading')}
        source={failed ? 'failed' : 'loaded'}
        skeleton={null}
        retry={shortlist.refetch}
        headingId="shortlist-heading"
        outOfDate={!warnedAbove && isAreaOutOfDate([shortlist])}
      >
        {(lastState) => lastState}
      </Area>
      {members?.length === 0 && <p className="max-w-reading text-muted-foreground">{translate('shortlist-empty')}</p>}
      {members && members.length > 0 && sectionList && (
        <Section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3 edge-to-edge:flex-col edge-to-edge:items-start">
            <p className="font-semibold">{translate('shortlist-not-invited')}</p>
            {sendButton()}
          </div>
          <MembersBySection
            members={members}
            sections={sectionList}
            foldPrefix="shortlist-"
            triggerText={(name, count) => (name === undefined ? translate('shortlist-no-section-trigger', { count }) : translate('shortlist-group-trigger', { name, count }))}
            renderNames={(shown, className) => <ShortlistNames members={shown} className={className} />}
          />
        </Section>
      )}
      {mail && (
        <MailDialog dialog={dialog} recipients={mail.recipients} texts={mail.texts} send={() => invite(mail.recipients)} onSent={onSent} onClosedUnsent={() => focusButtonOrPage(triggerId)} />
      )}
    </section>
  )
}
