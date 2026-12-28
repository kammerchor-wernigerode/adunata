import { useSyncExternalStore } from 'react'
import { saveFile } from '@/lib/saveFile'
import { succeeded } from '@/lib/succeeded'

type Download = 'running' | 'failed'

const timeLimitInMilliseconds = 30_000
const downloads = new Map<number, Download>()
const listeners = new Set<() => void>()

function keepDownload(gatheringId: number, download: Download | undefined) {
  if (download) downloads.set(gatheringId, download)
  else downloads.delete(gatheringId)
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
  const download = useSyncExternalStore(subscribeDownloads, () => downloads.get(gatheringId))

  async function start(address: string) {
    if (downloads.get(gatheringId) === 'running') return
    keepDownload(gatheringId, 'running')
    const saved = await succeeded(() => saveFrom(address))
    keepDownload(gatheringId, saved ? undefined : 'failed')
  }

  return { failed: download === 'failed', start }
}

async function saveFrom(address: string): Promise<boolean> {
  const response = await fetch(address, { signal: AbortSignal.timeout(timeLimitInMilliseconds) })
  const name = /filename\*=UTF-8''([^;]+)/i.exec(response.headers.get('Content-Disposition') ?? '')?.[1]
  if (response.status !== 200 || !name) return false
  saveFile(await response.blob(), decodeURIComponent(name))
  return true
}
