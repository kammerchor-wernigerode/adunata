import { parseISO } from 'date-fns'

function rangeParts(firstDay: string, lastDay: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).formatRangeToParts(parseISO(firstDay), parseISO(lastDay))
}

/** The abbreviated month of a date block, such as "Jun", or both months of a span across two, such as "Nov–Dez". */
export function blockMonths(firstDay: string, lastDay: string, locale: string): string {
  const month = new Intl.DateTimeFormat(locale, { month: 'short' })
  const [first, last] = [month.format(parseISO(firstDay)), month.format(parseISO(lastDay))]
  return first === last ? first : `${first}–${last}`
}

/** The day or days of a date block, such as "19." or "29.–1." in German and "19" or "29–1" in English. */
export function blockDays(firstDay: string, lastDay: string, locale: string): string {
  return rangeParts(firstDay, lastDay, locale)
    .filter((part) => part.type !== 'month' && part.type !== 'year')
    .map((part) => part.value)
    .join('')
    .replace(/\s/g, '')
}

/** A span in words, such as "12. bis 14. März" or "29. November bis 1. Dezember", with the given word between its ends. */
export function blockSpan(firstDay: string, lastDay: string, locale: string, joint: string): string {
  return rangeParts(firstDay, lastDay, locale)
    .map((part) => part.value)
    .join('')
    .replace(/\s*–\s*/, ` ${joint} `)
}
