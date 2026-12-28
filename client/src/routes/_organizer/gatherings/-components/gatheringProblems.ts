import type { FieldError as ServerFieldError } from '@/api/generated/model'
import { trimmed } from '@/lib/invisibleCharacter'
import type { GatheringValues, TimesOnDays } from './gatheringValues'
import { momentOf } from './timeZoneOffset'

export type GatheringField = keyof GatheringValues | 'responseDeadlineDays'

export type GatheringProblem = { field: string; code: ServerFieldError['code'] | 'incomplete' | 'notAfterStartInZones'; conflict?: string | null }

export function gatheringProblems({ title, places, firstDay, lastDay }: Pick<GatheringValues, 'title' | 'places' | 'firstDay' | 'lastDay'>, today: string, storedFirstDay: string | undefined): GatheringProblem[] {
  const problems: GatheringProblem[] = []
  if (!trimmed(title)) problems.push({ field: 'title', code: 'required' })
  if (places.length === 0) problems.push({ field: 'places', code: 'required' })
  if (!firstDay) problems.push({ field: 'firstDay', code: 'required' })
  else if (firstDay < today && firstDay !== storedFirstDay) problems.push({ field: 'firstDay', code: 'firstDayInPast' })
  if (!lastDay) problems.push({ field: 'lastDay', code: 'required' })
  else if (firstDay && lastDay < firstDay) problems.push({ field: 'lastDay', code: 'beforeFirstDay' })
  return problems
}

export function timeProblems({ firstDay, startTime, lastDay, endTime }: TimesOnDays, zones: { start: string; end: string }, halfTyped: { start: boolean; end: boolean }): GatheringProblem[] {
  if (halfTyped.start || halfTyped.end) {
    const incomplete: GatheringProblem[] = []
    if (halfTyped.start) incomplete.push({ field: 'startTime', code: 'incomplete' })
    if (halfTyped.end) incomplete.push({ field: 'endTime', code: 'incomplete' })
    return incomplete
  }
  if (startTime && !endTime) return [{ field: 'endTime', code: 'timeRequired' }]
  if (endTime && !startTime) return [{ field: 'startTime', code: 'timeRequired' }]
  if (!startTime || !firstDay || !lastDay || lastDay < firstDay) return []
  const start = momentOf(zones.start, `${firstDay}T${startTime}`)
  const end = momentOf(zones.end, `${lastDay}T${endTime}`)
  if (start === undefined || end === undefined || end > start) return []
  return [{ field: 'endTime', code: orderCode(zones) }]
}

function orderCode(zones: { start: string; end: string }) {
  return zones.start === zones.end ? 'notAfterStart' : 'notAfterStartInZones'
}

const dayCodes = new Set<ServerFieldError['code']>(['required', 'invalid', 'firstDayInPast', 'beforeFirstDay'])

export function problemOf(error: ServerFieldError, zones: { start: string; end: string }): GatheringProblem {
  if (error.field !== 'start' && error.field !== 'end') return error
  const [day, time, zone] = error.field === 'start' ? ['firstDay', 'startTime', 'startZone'] : ['lastDay', 'endTime', 'endZone']
  if (error.code === 'unknownTimeZone') return { field: zone, code: error.code }
  if (dayCodes.has(error.code)) return { field: day, code: error.code }
  return { field: time, code: error.code === 'notAfterStart' ? orderCode(zones) : error.code }
}
