import { useSyncExternalStore } from 'react'
import { useOrganizer } from '@/access/useOrganizer'
import { saveFile } from '@/lib/saveFile'
import { succeeded } from '@/lib/succeeded'

type Download = 'running' | 'failed'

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
  const download = useSyncExternalStore(subscribeDownloads, () => downloads.get(key))

  async function start(address: string) {
    if (downloads.get(key) === 'running') return
    keepDownload(key, 'running')
    const saved = await succeeded(() => saveFrom(address))
    keepDownload(key, saved ? undefined : 'failed')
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
