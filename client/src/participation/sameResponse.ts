import type { ResponseValues } from '@/api/generated/model'

const fields = ['status', 'arrival', 'departure', 'beds', 'bedCount', 'car', 'freeSeats', 'comment'] as const

export function sameResponse(one: ResponseValues, other: ResponseValues): boolean {
  return fields.every((field) => (one[field] ?? null) === (other[field] ?? null))
}
