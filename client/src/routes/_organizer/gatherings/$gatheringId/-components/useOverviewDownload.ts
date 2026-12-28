import { useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import type { Outcome } from '@/hooks/useSubmission'
import type { Message } from '@/l10n/translate'
import { messageOfAnswer, noAnswer, signedOut } from '@/lib/refusal'
import { sessionHasEnded } from '@/lib/session'
import { saveFile } from '@/lib/saveFile'
import { orFallback } from '@/lib/succeeded'

type Download = 'running' | Message

const timeLimitInMilliseconds = 30_000
const downloads = new Map<string, Download>()
const listeners = new Set<() => void>()

function keepDownload(key: string, download: Download | undefined) {
  if (download) downloads.set(key, download)
  else downloads.delete(key)
  for (const listener of listeners) listener()
}

function subscribeDownloads(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function forgetDownloads() {
  downloads.clear()
}

export function useOverviewDownload(gatheringId: number) {
  const key = `${useOrganizer()?.id}/${gatheringId}`
  const queryClient = useQueryClient()
  const download = useSyncExternalStore(subscribeDownloads, () => downloads.get(key))

  async function start(address: string) {
    if (downloads.get(key) === 'running') return
    keepDownload(key, 'running')
    const outcome = await orFallback(() => saveFrom(address), noAnswer)
    keepDownload(key, outcome === true ? undefined : outcome)
    if (outcome === signedOut && (await sessionHasEnded(queryClient)) && downloads.get(key) === signedOut) keepDownload(key, undefined)
  }

  return { failure: download === 'running' ? undefined : download, start }
}

async function saveFrom(address: string): Promise<Outcome> {
  const response = await fetch(address, { signal: AbortSignal.timeout(timeLimitInMilliseconds) })
  const name = /filename\*=UTF-8''([^;]+)/i.exec(response.headers.get('Content-Disposition') ?? '')?.[1]
  if (response.status !== 200) return messageOfAnswer({ status: response.status, data: await identifierIn(response) }, { gone: 'error-gathering-gone' })
  if (!name) return noAnswer
  saveFile(await response.blob(), decodeURIComponent(name))
  return true
}

function identifierIn(response: Response): Promise<unknown> | undefined {
  return response.status === 500 ? orFallback<unknown>(() => response.json(), undefined) : undefined
}
