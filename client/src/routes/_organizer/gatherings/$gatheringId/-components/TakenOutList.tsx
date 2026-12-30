import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { changeLineUpAt, getListGatheringsQueryKey } from '@/api/generated/api'
import type { GatheringLineUpMember, Section } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { Alert } from '@/components/ui/alert'
import { useSubmission } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'
import { resultRendered } from '@/lib/resultRendered'

/** The list "Taken out" of the section "At this gathering": every member of a line-up of the gathering who is taken out there, each with "Take back". After taking back, once the reloaded list shows, the focus moves to the heading of the list, or to the heading of the section once the list is empty. The notice names the member only when the server took the member back. */
export function TakenOutList({ gatheringId, lineUp, sections }: { gatheringId: number; lineUp: GatheringLineUpMember[]; sections: Section[] }) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const heading = useRef<HTMLHeadingElement>(null)
  const [notice, setNotice] = useState<Message>()
  const [refocus, setRefocus] = useState(0)
  const { action, failure, submit } = useSubmission()
  const listId = useId()
  const takenOut = lineUp.filter((member) => member.takenOut)
  const sectionNames = new Map(sections.map((section) => [section.id, section.name]))

  useEffect(() => {
    if (refocus === 0) return
    ;(heading.current ?? document.getElementById('invitations-heading'))?.focus()
  }, [refocus])

  function takeBack(invitationId: number, name: string) {
    setNotice(undefined)
    return submit(async () => {
      const result = await changeLineUpAt(gatheringId, { takeBack: [invitationId] })
      if (result.status !== 200) return messageOfAnswer(result, { gone: 'error-gathering-gone' })
      void queryClient.invalidateQueries({ queryKey: getListGatheringsQueryKey() })
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects(\/|$)|gatherings\/)/.test(String(queryKey[0])) })
      await resultRendered()
      if (result.data.takenBack > 0) setNotice({ id: 'taken-out-taken-back', args: { name } })
      setRefocus((count) => count + 1)
      return true
    }, takeBackId(invitationId))
  }

  function takeBackId(invitationId: number) {
    return `${listId}-take-back-${invitationId}`
  }

  return (
    <>
      {takenOut.length > 0 && (
        <div className="mb-4">
          <h3 ref={heading} tabIndex={-1} className="mb-1">
            {translate('taken-out-list', { count: takenOut.length })}
          </h3>
          <ul className="divide-y divide-border">
            {takenOut.map((member) => {
              const name = `${member.firstName} ${member.lastName}`
              const section = sectionNames.get(member.sectionId ?? 0)
              return (
                <li key={member.invitationId} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2">
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    <span className="min-w-0 font-medium wrap-anywhere">{name}</span>
                    {section && <span className="min-w-0 text-sm wrap-anywhere text-muted-foreground">{section}</span>}
                  </span>
                  <ActionButton
                    id={takeBackId(member.invitationId)}
                    variant="outline"
                    action={action}
                    runningText="running-save"
                    aria-label={translate('taken-out-take-back-name', { name })}
                    onClick={() => void takeBack(member.invitationId, name)}
                  >
                    {translate('taken-out-take-back')}
                  </ActionButton>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      <div role="status" className="mb-4 empty:hidden">
        {notice && <Alert variant="success">{translate(notice.id, notice.args)}</Alert>}
      </div>
      <div role="alert" className="mb-4 empty:hidden">
        {failure && <FailureAlert failure={failure} />}
      </div>
    </>
  )
}
