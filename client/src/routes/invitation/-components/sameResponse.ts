import type { ResponseValues } from '@/api/generated/model'

const fields = ['status', 'arrival', 'departure', 'beds', 'bedCount', 'car', 'freeSeats', 'comment'] as const

/** Whether two responses state the same values, taking an absent value as null. */
export function sameResponse(one: ResponseValues, other: ResponseValues): boolean {
  return fields.every((field) => (one[field] ?? null) === (other[field] ?? null))
}
