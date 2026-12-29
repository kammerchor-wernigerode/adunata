import { useId, useState } from 'react'
import { deleteGathering, useOverview } from '@/api/generated/api'
import type { Gathering, Overview } from '@/api/generated/model'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { Section } from '@/components/Section'
import { shownLongEnough } from '@/hooks/actionStore'
import { useTranslate } from '@/l10n/translate'
import { availableData } from '@/lib/source'
import { messageOfAnswer } from '@/lib/refusal'

export function DeleteGathering({ gathering, onDeleted }: { gathering: Gathering; onDeleted: () => Promise<void> }) {
  const id = useId()
  const translate = useTranslate()
  const overviewQuery = useOverview(gathering.id)
  const overview = availableData(overviewQuery)
  const liveConsequence = overview && consequenceOf(overview)
  const [lastConsequence, setLastConsequence] = useState(liveConsequence)
  if (liveConsequence !== undefined && liveConsequence !== lastConsequence) setLastConsequence(liveConsequence)
  const consequence = liveConsequence ?? lastConsequence
  if (consequence === undefined) return null

  function consequenceOf({ cancellationMails, rows }: Overview) {
    const open = !gathering.cancelled && !gathering.ended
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
      {consequence && <p className="mt-1 max-w-reading">{consequence}</p>}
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
