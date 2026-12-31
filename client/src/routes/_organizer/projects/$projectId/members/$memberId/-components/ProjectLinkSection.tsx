import { useId, useState } from 'react'
import { inviteToProject, notifyLineUp, remindLineUp, revokeLink, useListProjectGatherings } from '@/api/generated/api'
import type { LineUpEntry } from '@/api/generated/model'
import { Area } from '@/components/Area'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { MailQuestion, type MailToAsk } from '@/components/MailQuestion'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { messageOfAnswer, messageOfAnswerBelow, noAnswer } from '@/lib/refusal'
import { resultRendered } from '@/lib/resultRendered'
import { availableData, isAreaOutOfDate } from '@/lib/source'
import { orFallback } from '@/lib/succeeded'
import { takesResponses } from '../../../../-components/takesResponses'
import { memberGone, namesGone, projectAbove, projectGone } from './goneTexts'

const wrappingLabel = 'h-auto min-h-11 max-w-full py-2 whitespace-normal'

const notification = { text: 'project-link-notify', send: notifyLineUp, sent: 'project-link-notified', nobody: 'project-link-notified-nobody' } as const
const reminder = { text: 'project-link-remind', send: remindLineUp, sent: 'project-link-reminded', nobody: 'project-link-reminded-nobody' } as const

function lineUpMailOf(entry: LineUpEntry) {
  if (entry.notifiable) return notification
  return entry.remindable ? reminder : undefined
}

type ProjectLinkSectionProps = {
  projectId: number
  projectName: string
  noticeId: string
  entry: LineUpEntry
  warnedAbove: boolean
  /** Reads the member again after an action, with the notice of its success or nothing after a failure. */
  onDone: (notice?: Message) => Promise<unknown>
}

/** The section "Link to the project" of the page of one member: the state of the link and the newest mail of the project, "Invite again" for an active asked member, "Send invitation" or "Send reminder" for a member of the line-up who would receive the invitation to the project or its reminder and "Revoke link" while the link works. Those that send a mail ask first. */
export function ProjectLinkSection({ projectId, projectName, noticeId, entry, warnedAbove, onDone }: ProjectLinkSectionProps) {
  const translate = useTranslate()
  const [mail, setMail] = useState<MailToAsk>()
  const { action, pending, failure, submit, reset } = useSubmission({ fallbackId: 'project-link-heading' })
  const failedToLoad = useFailedToLoad()
  const gatheringsQuery = useListProjectGatherings(projectId)
  const gatherings = availableData(gatheringsQuery)
  const open = gatherings !== undefined && takesResponses(gatherings)
  const invitable = entry.asked && entry.active
  const gatheringsFailed = invitable && !gatherings && failedToLoad(gatheringsQuery)
  const sectionId = useId()
  const inviteAgainId = useId()
  const revokeId = useId()
  const name = `${entry.firstName} ${entry.lastName}`
  const { link } = entry
  const lineUpMail = lineUpMailOf(entry)
  const lineUpMailId = `${sectionId}-${lineUpMail?.text}`
  const state = link
    ? [translate(`invitation-link-${link.state}`), link.mail && translate(`invitation-mail-${link.mail}`)].filter(Boolean).join(', ')
    : translate(entry.gatherings.some((gathering) => gathering.notified) ? 'project-link-none' : 'notify-not-notified')

  async function readAgainAfter(run: () => Promise<Outcome>, success: string): Promise<Outcome> {
    const outcome = await orFallback(run, noAnswer)
    if (!namesGone(outcome)) await onDone(outcome === true ? { id: success, args: { name } } : undefined)
    await resultRendered()
    return outcome
  }

  async function inviteAgain(): Promise<Outcome> {
    const result = await inviteToProject(projectId, { memberIds: [entry.memberId] })
    if (result.status !== 201) return messageOfAnswer(result, { gone: projectGone })
    return result.data.count > 0 || { id: 'asked-invite-nobody', args: { name } }
  }

  async function mailLineUp({ send, nobody }: typeof notification | typeof reminder): Promise<Outcome> {
    const result = await send(projectId, { memberIds: [entry.memberId] })
    if (result.status !== 201) return messageOfAnswer(result, { gone: projectGone })
    return result.data.count > 0 || { id: nobody, args: { name } }
  }

  async function revoke(): Promise<Outcome> {
    const result = await revokeLink(projectId, entry.memberId)
    return result.status === 204 || messageOfAnswerBelow(projectAbove(projectId), result, { gone: memberGone(name) })
  }

  function ask(openerId: string, text: string, send: MailToAsk['send']) {
    reset()
    setMail({
      openerId,
      noticeId,
      label: translate(text),
      title: translate(`${text}-title`, { name }),
      description: translate(`${text}-text`, { name, project: projectName }),
      replacesLink: link?.state === 'active',
      send,
    })
  }

  return (
    <Section aria-labelledby="project-link-heading">
      <h2 id="project-link-heading" tabIndex={-1} className="mb-2">
        {translate('project-link-title')}
      </h2>
      <p className="mb-3 max-w-reading text-sm text-muted-foreground">{state}</p>
      <div>
        <Area name={translate('project-link-title')} source={gatheringsFailed ? 'failed' : 'loaded'} skeleton={null} retry={gatheringsQuery.refetch} headingId="project-link-heading" outOfDate={invitable && !warnedAbove && isAreaOutOfDate([gatheringsQuery])}>
          {null}
        </Area>
      </div>
      <div className="mt-3 flex flex-wrap gap-3 empty:hidden">
        {invitable && open && (
          <Button
            id={inviteAgainId}
            variant="outline"
            disabled={pending}
            className={wrappingLabel}
            onClick={() => ask(inviteAgainId, 'asked-invite-again', () => readAgainAfter(inviteAgain, 'asked-invited-again'))}
          >
            {translate('asked-invite-again')}
          </Button>
        )}
        {lineUpMail && (
          <Button
            id={lineUpMailId}
            variant="outline"
            disabled={pending}
            className={wrappingLabel}
            onClick={() => ask(lineUpMailId, lineUpMail.text, () => readAgainAfter(() => mailLineUp(lineUpMail), lineUpMail.sent))}
          >
            {translate(lineUpMail.text)}
          </Button>
        )}
        {link?.state === 'active' && (
          <ActionButton id={revokeId} action={action} runningText="running-save" variant="outline" onClick={() => void submit(() => readAgainAfter(revoke, 'invitation-revoked'), revokeId)}>
            {translate('invitation-revoke')}
          </ActionButton>
        )}
      </div>
      <div role="alert" className="mt-3 empty:mt-0">
        {failure && <FailureAlert failure={failure} />}
      </div>
      <MailQuestion mail={mail} onClose={() => setMail(undefined)} />
    </Section>
  )
}
