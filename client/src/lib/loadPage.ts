import { untilPageAppears } from '@/lib/pageClock'

type PageRequests<Critical> = {
  critical: Promise<Critical>
  secondary: Promise<unknown>[]
  waitsFor?: (critical: Critical) => Promise<unknown>[]
}

export async function loadPage<Critical>({ critical, secondary, waitsFor = () => secondary }: PageRequests<Critical>): Promise<void> {
  void Promise.allSettled([critical, ...secondary])
  const awaited = waitsFor(await critical)
  await Promise.race([Promise.allSettled(awaited), untilPageAppears()])
}
