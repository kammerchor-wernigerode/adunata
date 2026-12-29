import { useId, useRef, useState } from 'react'
import { deleteSection, useListMembers } from '@/api/generated/api'
import type { Section as EnsembleSection } from '@/api/generated/model'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { LoadFailed } from '@/components/LoadFailed'
import { Section } from '@/components/Section'
import { shownLongEnough } from '@/hooks/actionStore'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useTranslate } from '@/l10n/translate'
import { loadedData } from '@/lib/source'
import { countMembers } from '@/roster/sectionFilter'
import { messageOfAnswer, noAnswer } from '@/lib/refusal'

type DeleteSectionProps = {
  section: EnsembleSection
  locked: boolean
  unsaved: boolean
  onDeleted: (count: number) => Promise<void>
  onQuestionChange?: (open: boolean) => void
}

export function DeleteSection({ section, locked, unsaved, onDeleted, onQuestionChange }: DeleteSectionProps) {
  const failedToLoad = useFailedToLoad()
  const id = useId()
  const translate = useTranslate()
  const failureArea = useRef<HTMLDivElement>(null)
  const members = useListMembers()
  const failedMembers = failedToLoad(members)
  const memberList = failedMembers ? undefined : loadedData(members)
  const liveCount = memberList && countMembers(memberList, `${section.id}`)
  const [askedCount, setAskedCount] = useState<number>()
  const count = askedCount ?? liveCount
  const consequence = count === undefined ? undefined : translate('section-delete-consequence', { name: section.name, count })

  async function remove() {
    if (count === undefined) return noAnswer
    const result = await deleteSection(section.id)
    if (result.status !== 204 && result.status !== 404) return messageOfAnswer(result)
    await shownLongEnough()
    await onDeleted(count)
    return true
  }

  function focusRetry(event: Event) {
    const retry = failureArea.current?.querySelector('button')
    if (!retry) return
    event.preventDefault()
    retry.focus()
  }

  return (
    <Section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} tabIndex={-1} className="font-heading text-lg">
        {translate('section-delete')}
      </h2>
      <div className="mt-2 mb-3">
        {consequence !== undefined && <p className="wrap-anywhere">{consequence}</p>}
        {consequence === undefined && failedMembers && (
          <div ref={failureArea}>
            <LoadFailed retry={members.refetch} focusAfterwards={`${id}-heading`} />
          </div>
        )}
      </div>
      <DestructiveQuestion
        label={translate('section-delete')}
        title={translate('section-delete-title', { name: section.name })}
        description={[consequence, unsaved && translate('section-delete-unsaved')].filter(Boolean).join(' ')}
        disabled={locked || count === undefined}
        runningText="running-delete"
        onConfirm={remove}
        onOpenChange={(open) => {
          setAskedCount(open ? liveCount : undefined)
          onQuestionChange?.(open)
        }}
        onCloseAutoFocus={focusRetry}
      />
    </Section>
  )
}
