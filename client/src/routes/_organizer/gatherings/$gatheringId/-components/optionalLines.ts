import type { Gathering } from '@/api/generated/model'
import { showsTimes } from '@/lib/dayOrTime'

export type OptionalLine = 'times' | 'projects' | 'cancelled' | 'ended' | 'deadline' | 'description'

export function optionalLines(gathering: Gathering): OptionalLine[] {
  const shown: [OptionalLine, boolean][] = [
    ['times', showsTimes(gathering)],
    ['projects', gathering.projects.length > 0],
    ['cancelled', gathering.cancelled],
    ['ended', gathering.ended],
    ['deadline', Boolean(gathering.lastDayToAnswer)],
    ['description', Boolean(gathering.description)],
  ]
  return shown.filter(([, shows]) => shows).map(([line]) => line)
}

export function offersEdit({ cancelled, ended }: Gathering): boolean {
  return !cancelled && !ended
}
