import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { changeLineUpAt, useListLineUpAt, useListSections } from '@/api/generated/api'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'

/** The list "Taken out" of the section "At this gathering": every member of a line-up of the gathering who is taken out there, each with "Take back". After taking back the focus moves to the heading of the list, or to the heading of the section once the list is empty. */
export function TakenOutList({ gatheringId }: { gatheringId: number }) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const lineUp = dataOf(useListLineUpAt(gatheringId).data)
  const sections = dataOf(useListSections().data)
  const heading = useRef<HTMLHeadingElement>(null)
  const [notice, setNotice] = useState('')
  const { pending, failed, submit } = useSubmission()
  const takenOut = lineUp?.filter((member) => member.takenOut) ?? []
  const sectionNames = new Map(sections?.map((section) => [section.id, section.name]))

  function takeBack(invitationId: number, name: string) {
    setNotice('')
    return submit(async () => {
      const result = await changeLineUpAt(gatheringId, { takeBack: [invitationId] })
      if (result.status !== 200) return false
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) })
      setNotice(translate('taken-out-taken-back', { name }))
      const target = takenOut.length > 1 ? heading.current : document.getElementById('invitations-heading')
      target?.focus()
      return true
    })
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
                    <span className="min-w-0 wrap-anywhere">{name}</span>
                    {section && <span className="text-sm text-muted-foreground">{section}</span>}
                  </span>
                  <Button
                    variant="outline"
                    disabled={pending}
                    className="h-auto min-h-11 max-w-full py-2 whitespace-normal"
                    onClick={() => void takeBack(member.invitationId, name)}
                  >
                    <span aria-hidden="true">{translate('taken-out-take-back')}</span>
                    <span className="sr-only">{translate('taken-out-take-back-name', { name })}</span>
                  </Button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      <div role="status" className="mb-4 empty:hidden">
        {notice && <Alert variant="success">{notice}</Alert>}
      </div>
      <div role="alert" className="mb-4 empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </>
  )
}
