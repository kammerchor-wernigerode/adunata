import type { ResponseCounts } from '@/api/generated/model'

export function pendingInvitations(count: number): ResponseCounts {
  return { accepted: 0, tentative: 0, declined: 0, pending: count, notified: 0 }
}
