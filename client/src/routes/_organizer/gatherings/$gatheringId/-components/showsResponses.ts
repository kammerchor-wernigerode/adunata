import type { Gathering, Overview } from '@/api/generated/model'

export function showsResponses(gathering: Gathering, overview: Overview | undefined): boolean {
  return overview === undefined || overview.rows.length > 0 || gathering.cancelled || gathering.ended
}
