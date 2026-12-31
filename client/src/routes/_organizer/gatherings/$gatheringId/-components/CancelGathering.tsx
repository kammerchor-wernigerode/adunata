import { useQueryClient } from '@tanstack/react-query'
import { cancel, overview } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'
import { orFallback } from '@/lib/succeeded'
import { changeOverviewRows } from '../../-components/overviewRows'

type CancelGatheringProps = {
  gathering: Gathering
  onCancelled: () => Promise<void>
  onQuestionChange: (open: boolean) => void
}

export function CancelGathering({ gathering, onCancelled, onQuestionChange }: CancelGatheringProps) {
  const translate = useTranslate()
  const queryClient = useQueryClient()

  async function loadConsequence() {
    const response = await orFallback(() => overview(gathering.id), undefined)
    if (response?.status !== 200) return undefined
    const { cancellationMails } = response.data
    if (typeof cancellationMails !== 'number') return undefined
    return { description: cancellationMails > 0 ? translate('gathering-delete-mails', { count: cancellationMails }) : undefined }
  }

  async function confirm() {
    const response = await cancel(gathering.id)
    const { status } = response
    const cancelledOrEndedMeanwhile = status === 422
    if (status !== 204 && !cancelledOrEndedMeanwhile) return messageOfAnswer(response, { gone: 'error-gathering-gone' })
    const endedMeanwhile = response.status === 422 && response.data.errors.some(({ code }) => code === 'ended')
    if (!endedMeanwhile) await changeOverviewRows(queryClient, gathering.id, (row) => (row.notified ? { ...row, mail: 'waiting' } : row))
    await onCancelled()
    return true
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      <DestructiveQuestion
        label={translate('gathering-cancel')}
        title={translate('gathering-cancel-title', { title: gathering.title })}
        description={translate('line-up-cancel-consequence')}
        loadDescription={loadConsequence}
        runningText="running-cancel"
        onConfirm={confirm}
        onOpenChange={onQuestionChange}
      />
    </div>
  )
}
