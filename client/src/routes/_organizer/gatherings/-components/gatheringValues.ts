import type { DayOrTimeInput, Gathering, GatheringInput } from '@/api/generated/model'
import { clockOf, dayOf, hasTimes, type StartAndEnd } from '@/lib/dayOrTime'

export type GatheringValues = {
  title: string
  places: string[]
  description: string
  projectIds: number[]
  firstDay: string
  startTime: string
  lastDay: string
  endTime: string
  startZone: string
  endZone: string
}

export type TimeValues = Pick<GatheringValues, 'startTime' | 'endTime' | 'startZone' | 'endZone'>

export type TimesOnDays = TimeValues & Pick<GatheringValues, 'firstDay' | 'lastDay'>

const noTimes: TimeValues = { startTime: '', endTime: '', startZone: '', endZone: '' }

export function valuesOf(gathering: Gathering): GatheringValues {
  const { start, end } = gathering
  return {
    title: gathering.title,
    places: gathering.places,
    description: gathering.description ?? '',
    projectIds: gathering.projectIds,
    firstDay: dayOf(start),
    lastDay: dayOf(end),
    ...timesOf(gathering),
  }
}

function timesOf(gathering: StartAndEnd): TimeValues {
  if (!hasTimes(gathering)) return noTimes
  const { start, end } = gathering
  return { startTime: clockOf(start), endTime: clockOf(end), startZone: start.timeZone, endZone: end.timeZone }
}

export function emptyValues(projectIds: number[]): GatheringValues {
  return { title: '', places: [], description: '', projectIds, firstDay: '', lastDay: '', ...noTimes }
}

export function zonesOf({ startZone, endZone }: TimeValues, otherZones: boolean, instanceTimeZone: string): { start: string; end: string } {
  return otherZones ? { start: startZone || instanceTimeZone, end: endZone || instanceTimeZone } : { start: instanceTimeZone, end: instanceTimeZone }
}

function edgeOf(day: string, time: string, timeZone: string): DayOrTimeInput {
  return time ? { dateTime: `${day}T${time}:00`, timeZone } : { date: day }
}

export function inputOf({ title, places, description, projectIds, firstDay, startTime, lastDay, endTime }: GatheringValues, zones: { start: string; end: string }): GatheringInput {
  return { title, places, description, projectIds, start: edgeOf(firstDay, startTime, zones.start), end: edgeOf(lastDay, endTime, zones.end) }
}

export function dayOfInput({ date, dateTime }: DayOrTimeInput): string {
  return date ?? dateTime?.slice(0, 10) ?? ''
}
