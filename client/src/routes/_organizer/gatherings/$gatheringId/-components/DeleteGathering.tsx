import { useId } from 'react'
import { deleteGathering, useOverview } from '@/api/generated/api'
import type { Gathering, Overview } from '@/api/generated/model'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { Section } from '@/components/Section'
import { SkeletonFrame } from '@/components/SkeletonFrame'
import { SkeletonLine } from '@/components/SkeletonLine'
import { shownLongEnough } from '@/hooks/actionStore'
import { useAreaState } from '@/hooks/useAreaState'
import { useTranslate } from '@/l10n/translate'
import { availableData, sourceOf } from '@/lib/source'
import { messageOfAnswer } from '@/lib/refusal'

export function DeleteGathering({ gathering, deleted, onDeleted }: { gathering: Gathering; deleted: boolean; onDeleted: () => Promise<void> }) {
  const id = useId()
  const translate = useTranslate()
  const query = useOverview(gathering.id, { query: { enabled: !deleted } })
  const state = useAreaState(sourceOf(query).state)
  const overview = availableData(query)
  const open = !gathering.cancelled && !gathering.ended
  const consequence = overview ? consequenceOf(overview) : possibleConsequence()

  function possibleConsequence() {
    return [open ? translate('line-up-cancel-consequence') : '', translate('gathering-delete-responses')].filter(Boolean).join(' ')
  }

  function consequenceOf({ cancellationMails, rows }: Overview) {
    const mails = open ? cancellationMails : 0
    const responded = rows.some((row) => row.status !== 'pending')
    return [mails > 0 ? translate('gathering-delete-mails', { count: mails }) : '', mails > 0 || responded ? translate('gathering-delete-responses') : '']
      .filter(Boolean)
      .join(' ')
  }

  async function remove() {
    const result = await deleteGathering(gathering.id)
    if (result.status !== 204 && result.status !== 404) return messageOfAnswer(result)
    await shownLongEnough()
    await onDeleted()
    return true
  }

  return (
    <Section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="font-heading text-lg">
        {translate('gathering-delete')}
      </h2>
      {state === 'skeleton' && (
        <SkeletonFrame className="mt-1 max-w-reading">
          <SkeletonLine bar="w-3/5" />
        </SkeletonFrame>
      )}
      {state !== 'skeleton' && consequence && <p className="mt-1 max-w-reading">{consequence}</p>}
      <div className="mt-3">
        <DestructiveQuestion
          label={translate('gathering-delete')}
          title={translate('gathering-delete-title', { title: gathering.title })}
          description={consequence}
          runningText="running-delete"
          onConfirm={remove}
        />
      </div>
    </Section>
  )
}
