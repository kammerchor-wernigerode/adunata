import { useId } from 'react'
import { inviteToProject, notifyLineUp, remindLineUp, revokeLink, useListProjectGatherings } from '@/api/generated/api'
import type { LineUpEntry } from '@/api/generated/model'
import { Area } from '@/components/Area'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { Section } from '@/components/Section'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { messageOfAnswer, messageOfAnswerBelow, noAnswer } from '@/lib/refusal'
import { resultRendered } from '@/lib/resultRendered'
import { availableData, isAreaOutOfDate } from '@/lib/source'
import { orFallback } from '@/lib/succeeded'
import { takesResponses } from '../../../../-components/takesResponses'
import { memberGone, namesGone, projectAbove, projectGone } from './goneTexts'

const notification = { send: notifyLineUp, hint: 'project-link-notify-hint', sent: 'project-link-notified', nobody: 'project-link-notified-nobody' } as const
const reminder = { send: remindLineUp, hint: 'project-link-resend-hint', sent: 'project-link-reminded', nobody: 'project-link-reminded-nobody' } as const

function mailOf(entry: LineUpEntry) {
  if (entry.notifiable) return notification
  return entry.remindable ? reminder : undefined
}

type ProjectLinkSectionProps = {
  projectId: number
  entry: LineUpEntry
  warnedAbove: boolean
  /** Reads the member again after an action, with the notice of its success or nothing after a failure. */
  onDone: (notice?: Message) => Promise<unknown>
}

/** The section "Link to the project" of the page of one member: the state of the link and the newest mail of the project, "Invite again" for an active asked member, "Resend" for a member of the line-up who would receive the invitation to the project or its reminder and "Revoke link" while the link works. */
export function ProjectLinkSection({ projectId, entry, warnedAbove, onDone }: ProjectLinkSectionProps) {
  const translate = useTranslate()
  const { action, failure, submit } = useSubmission({ fallbackId: 'project-link-heading' })
  const failedToLoad = useFailedToLoad()
  const gatheringsQuery = useListProjectGatherings(projectId)
  const gatherings = availableData(gatheringsQuery)
  const open = gatherings !== undefined && takesResponses(gatherings)
  const invitable = entry.asked && entry.active
  const gatheringsFailed = invitable && !gatherings && failedToLoad(gatheringsQuery)
  const inviteAgainId = useId()
  const resendId = useId()
  const revokeId = useId()
  const name = `${entry.firstName} ${entry.lastName}`
  const { link } = entry
  const mail = mailOf(entry)
  const state = link
    ? [translate(`invitation-link-${link.state}`), link.mail && translate(`invitation-mail-${link.mail}`)].filter(Boolean).join(', ')
    : translate('notify-not-notified')

  function act(run: () => Promise<Outcome>, notice: Message, pressedId: string) {
    return submit(async () => {
      const outcome = await orFallback(run, noAnswer)
      if (!namesGone(outcome)) await onDone(outcome === true ? notice : undefined)
      await resultRendered()
      return outcome
    }, pressedId)
  }

  function inviteAgain() {
    return act(async () => {
      const result = await inviteToProject(projectId, { memberIds: [entry.memberId] })
      if (result.status !== 201) return messageOfAnswer(result, { gone: projectGone })
      return result.data.count > 0 || { id: 'asked-invite-nobody', args: { name } }
    }, { id: 'asked-invited-again', args: { name } }, inviteAgainId)
  }

  function resend({ send, sent, nobody }: typeof notification | typeof reminder) {
    return act(async () => {
      const result = await send(projectId, { memberIds: [entry.memberId] })
      if (result.status !== 201) return messageOfAnswer(result, { gone: projectGone })
      return result.data.count > 0 || { id: nobody, args: { name } }
    }, { id: sent, args: { name } }, resendId)
  }

  function revoke() {
    return act(async () => {
      const result = await revokeLink(projectId, entry.memberId)
      return result.status === 204 || messageOfAnswerBelow(projectAbove(projectId), result, { gone: memberGone(name) })
    }, { id: 'invitation-revoked', args: { name } }, revokeId)
  }

  return (
    <Section aria-labelledby="project-link-heading">
      <h2 id="project-link-heading" tabIndex={-1} className="mb-2">
        {translate('project-link-title')}
      </h2>
      <p className="mb-3 max-w-reading text-sm text-muted-foreground">{state}</p>
      {mail && <p className="mb-3 max-w-reading">{translate(mail.hint)}</p>}
      <div>
        <Area name={translate('project-link-title')} source={gatheringsFailed ? 'failed' : 'loaded'} skeleton={null} retry={gatheringsQuery.refetch} headingId="project-link-heading" outOfDate={invitable && !warnedAbove && isAreaOutOfDate([gatheringsQuery])}>
          {null}
        </Area>
      </div>
      <div className="mt-3 flex flex-wrap gap-3 empty:hidden">
        {invitable && open && (
          <ActionButton id={inviteAgainId} action={action} runningText="running-send" variant="outline" onClick={() => void inviteAgain()}>
            {translate('asked-invite-again')}
          </ActionButton>
        )}
        {mail && (
          <ActionButton id={resendId} action={action} runningText="running-send" variant="outline" onClick={() => void resend(mail)}>
            {translate('invitation-resend')}
          </ActionButton>
        )}
        {link?.state === 'active' && (
          <ActionButton id={revokeId} action={action} runningText="running-save" variant="outline" onClick={() => void revoke()}>
            {translate('invitation-revoke')}
          </ActionButton>
        )}
      </div>
      <div role="alert" className="mt-3 empty:mt-0">
        {failure && <FailureAlert failure={failure} />}
      </div>
    </Section>
  )
}
