import { cancel } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { useTranslate } from '@/l10n/translate'

type CancelGatheringProps = {
  gathering: Gathering
  mailNotCertain: boolean
  onCancelled: () => Promise<void>
  onQuestionChange: (open: boolean) => void
}

export function CancelGathering({ gathering, mailNotCertain, onCancelled, onQuestionChange }: CancelGatheringProps) {
  const translate = useTranslate()

  async function confirm() {
    if ((await cancel(gathering.id)).status !== 204) return false
    await onCancelled()
    return true
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      <DestructiveQuestion
        label={translate('gathering-cancel')}
        title={translate('gathering-cancel-title', { title: gathering.title })}
        description={translate(gathering.projectIds.length > 0 || mailNotCertain ? 'line-up-cancel-consequence' : 'gathering-cancel-consequence')}
        onConfirm={confirm}
        onOpenChange={onQuestionChange}
      />
    </div>
  )
}
