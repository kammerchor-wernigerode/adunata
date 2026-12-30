import type { Overview } from '@/api/generated/model'

export function showsResponses(overview: Overview | undefined): boolean {
  return overview === undefined || overview.rows.length > 0
}
