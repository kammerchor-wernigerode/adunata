import { useState } from 'react'
import type { LineUpEntry } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { useFocusAfterQuestion } from '@/hooks/useFocusAfterQuestion'
import { useSubmission } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { AskedLineUp } from './AskedLineUp'
import { RemoveFromLineUp } from './RemoveFromLineUp'

type MemberLineUpProps = {
  projectId: number
  entry: LineUpEntry
  onDone: (notice?: Message) => Promise<unknown>
}

export function MemberLineUp({ projectId, entry, onDone }: MemberLineUpProps) {
  const translate = useTranslate()
  const submission = useSubmission({ fallbackId: 'member-line-up-heading' })
  const { failure, pending, reset } = submission
  const loadedView = entry.asked ? 'asked' : 'line-up'
  const [askingView, setAskingView] = useState<typeof loadedView>()
  const view = askingView ?? loadedView
  useFocusAfterQuestion(askingView !== undefined, view)

  function keepViewWhileAsking(open: boolean) {
    reset()
    setAskingView(open ? view : undefined)
  }

  return (
    <Section aria-labelledby="member-line-up-heading">
      <h2 id="member-line-up-heading" tabIndex={-1}>
        {translate('line-up-member-section')}
      </h2>
      {view === 'asked' ? (
        <AskedLineUp projectId={projectId} entry={entry} submission={submission} onDone={onDone} onQuestionChange={keepViewWhileAsking} />
      ) : (
        <RemoveFromLineUp projectId={projectId} entry={entry} disabled={pending} onQuestionChange={keepViewWhileAsking} />
      )}
      <div role="alert" className="mt-2 max-w-reading empty:hidden">
        {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
      </div>
    </Section>
  )
}
