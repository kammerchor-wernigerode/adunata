import { useOrganizer } from '@/access/useOrganizer'
import { signedOutReport } from '@/api/organizerRequest'
import { shownLongEnough } from '@/hooks/actionStore'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { messageOfAnswer, noAnswer } from '@/lib/refusal'
import { saveFile } from '@/lib/saveFile'
import { orFallback } from '@/lib/succeeded'

const timeLimitInMilliseconds = 30_000

export const downloadId = 'download-overview'

export function useOverviewDownload(gatheringId: number) {
  const key = `overview-download/${useOrganizer()?.id}/${gatheringId}`
  const { action, failure, submit } = useSubmission({ sharedKey: key })

  async function start(address: string) {
    await submit(() => saveFrom(address), downloadId)
  }

  return { action, failure, start }
}

async function saveFrom(address: string): Promise<Outcome> {
  const reportSignedOut = signedOutReport()
  const response = await fetch(address, { signal: AbortSignal.timeout(timeLimitInMilliseconds) })
  reportSignedOut(response)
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
