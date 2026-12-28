const minute = 60_000
const day = 24 * 60 * minute
const formats = new Map<string, Intl.DateTimeFormat | undefined>()

function formatOf(timeZone: string) {
  if (!formats.has(timeZone)) formats.set(timeZone, newFormat(timeZone))
  return formats.get(timeZone)
}

function newFormat(timeZone: string) {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
  } catch {
    return undefined
  }
}

function offsetAtMoment(format: Intl.DateTimeFormat, moment: number): number {
  const parts = new Map(format.formatToParts(moment).map(({ type, value }) => [type, Number(value)]))
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? 0
  return Math.round((Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute')) - moment) / minute)
}

export function offsetAt(timeZone: string, wallClock: string): number | undefined {
  const format = formatOf(timeZone)
  const wall = Date.parse(`${wallClock}Z`)
  if (!format || Number.isNaN(wall)) return undefined
  const before = offsetAtMoment(format, wall - day)
  const after = offsetAtMoment(format, wall + day)
  const holds = (offset: number) => offsetAtMoment(format, wall - offset * minute) === offset
  const holding = [before, after].filter(holds)
  return holding.length > 0 ? Math.max(...holding) : before
}

export function momentOf(timeZone: string, wallClock: string): number | undefined {
  const offset = offsetAt(timeZone, wallClock)
  return offset === undefined ? undefined : Date.parse(`${wallClock}Z`) - offset * minute
}

export function offsetTextAt(timeZone: string, wallClock: string): string | undefined {
  const minutes = offsetAt(timeZone, wallClock)
  if (minutes === undefined) return undefined
  const [hours, rest] = [Math.floor(Math.abs(minutes) / 60), Math.abs(minutes) % 60]
  return `UTC${minutes < 0 ? '-' : '+'}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`
}
