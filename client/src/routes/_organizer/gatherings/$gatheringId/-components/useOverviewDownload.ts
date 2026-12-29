import { useQueryClient } from '@tanstack/react-query'
import { useOrganizer } from '@/access/useOrganizer'
import { shownLongEnough, useActions } from '@/hooks/actionStore'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { messageOfAnswer, noAnswer, signedOut } from '@/lib/refusal'
import { sessionHasEnded } from '@/lib/session'
import { saveFile } from '@/lib/saveFile'
import { orFallback } from '@/lib/succeeded'

const timeLimitInMilliseconds = 30_000

export const downloadId = 'download-overview'

export function useOverviewDownload(gatheringId: number) {
  const key = `overview-download/${useOrganizer()?.id}/${gatheringId}`
  const queryClient = useQueryClient()
  const { action, failure, submit, reset } = useSubmission({ sharedKey: key, checksSession: false })
  const failedSignedOut = () => useActions.getState()[key]?.failure === signedOut

  async function start(address: string) {
    await submit(() => saveFrom(address), downloadId)
    if (failedSignedOut() && (await sessionHasEnded(queryClient)) && failedSignedOut()) reset()
  }

  return { action, failure, start }
}

async function saveFrom(address: string): Promise<Outcome> {
  const response = await fetch(address, { signal: AbortSignal.timeout(timeLimitInMilliseconds) })
  const name = /filename\*=UTF-8''([^;]+)/i.exec(response.headers.get('Content-Disposition') ?? '')?.[1]
  if (response.status !== 200) return messageOfAnswer({ status: response.status, data: await identifierIn(response) }, { gone: 'error-gathering-gone' })
  if (!name) return noAnswer
  const file = await response.blob()
  await shownLongEnough()
  saveFile(file, decodeURIComponent(name))
  return true
}

function identifierIn(response: Response): Promise<unknown> | undefined {
  return response.status === 500 ? orFallback<unknown>(() => response.json(), undefined) : undefined
}
