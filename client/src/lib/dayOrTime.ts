import type { DayOrTime, ZonedTime } from '@/api/generated/model'

export type StartAndEnd = { start: DayOrTime; end: DayOrTime }

export type MarkedDays = StartAndEnd & { daysProbable: boolean }

export function dayOf(value: DayOrTime): string {
  return 'date' in value ? value.date : value.dateTime.slice(0, 10)
}

export function clockOf(value: ZonedTime): string {
  return value.dateTime.slice(11, 16)
}

export function hasTimes(gathering: StartAndEnd): gathering is { start: ZonedTime; end: ZonedTime } {
  return 'dateTime' in gathering.start && 'dateTime' in gathering.end
}

export function showsTimes(gathering: MarkedDays): boolean {
  return hasTimes(gathering) || gathering.daysProbable
}

function wallClockOf(value: DayOrTime): string {
  return 'date' in value ? value.date : value.dateTime.slice(0, 16)
}

export function compareStarts(a: { start: DayOrTime }, b: { start: DayOrTime }): number {
  return wallClockOf(a.start).localeCompare(wallClockOf(b.start))
}
