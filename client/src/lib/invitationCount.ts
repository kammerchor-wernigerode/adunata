import type { ResponseCounts } from '@/api/generated/model'

export function invitationCount({ accepted, tentative, declined, pending }: ResponseCounts): number {
  return accepted + tentative + declined + pending
}
