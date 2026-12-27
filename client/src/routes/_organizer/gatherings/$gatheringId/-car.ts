import type { Car } from '@/api/generated/model'
import type { Translate } from '@/l10n/translate'

/** The car of a response as text: the car with its free seats, "no car", "needs a ride", or nothing without a statement. */
export function carSummary(translate: Translate, { car, freeSeats }: { car?: Car | null; freeSeats?: number | null }): string {
  if (car === 'drive') return translate('overview-free-seats', { count: freeSeats ?? 0 })
  if (car === 'none') return translate('overview-car-none')
  if (car === 'ride') return translate('overview-car-ride')
  return ''
}
