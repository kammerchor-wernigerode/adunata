import { expect } from '../support/fixtures.ts'

export function isoDay(offset: number): string {
  const day = new Date()
  day.setDate(day.getDate() + offset)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

export async function created<T>(response: Promise<{ ok: () => boolean; json: () => Promise<unknown> }>): Promise<T> {
  const answer = await response
  expect(answer.ok()).toBe(true)
  return (await answer.json()) as T
}
