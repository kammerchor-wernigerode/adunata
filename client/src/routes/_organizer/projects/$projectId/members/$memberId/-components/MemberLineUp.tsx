import { useState } from 'react'
import type { LineUpEntry } from '@/api/generated/model'
import { useFocusAfterQuestion } from '@/hooks/useFocusAfterQuestion'
import type { Message } from '@/l10n/translate'
import { AskedLineUp } from './AskedLineUp'
import { RemoveFromLineUp } from './RemoveFromLineUp'

type MemberLineUpProps = {
  projectId: number
  entry: LineUpEntry
  onDone: (notice?: Message) => Promise<unknown>
}

export function MemberLineUp({ projectId, entry, onDone }: MemberLineUpProps) {
  const loadedView = entry.asked ? 'asked' : 'line-up'
  const [askingView, setAskingView] = useState<typeof loadedView>()
  const view = askingView ?? loadedView
  useFocusAfterQuestion(askingView !== undefined, view)

  function keepViewWhileAsking(open: boolean) {
    setAskingView(open ? view : undefined)
  }

  if (view === 'asked') return <AskedLineUp projectId={projectId} entry={entry} onDone={onDone} onQuestionChange={keepViewWhileAsking} />
  return <RemoveFromLineUp projectId={projectId} entry={entry} onQuestionChange={keepViewWhileAsking} />
}
