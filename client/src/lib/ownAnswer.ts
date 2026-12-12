import type { ResponseValues } from '@/api/generated/model'
import type { Translate } from '@/l10n/translate'

/** A stored response in a few words: its status and, when it states one, the car with its free seats or the search for a ride, such as "Ja, ohne Auto". */
export function ownAnswer(translate: Translate, { status, car, freeSeats }: ResponseValues): string {
  const word = translate(`response-status-${status}`)
  if (car === 'drive') return `${word}, ${translate('response-own-car-yes', { count: freeSeats ?? 0 })}`
  if (car === 'none') return `${word}, ${translate('response-own-car-none')}`
  if (car === 'ride') return `${word}, ${translate('response-own-car-ride')}`
  return word
}
