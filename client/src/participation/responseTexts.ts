import { formTexts, type Texts } from '@/lib/refusal'

export const linkTexts = { ...formTexts, gone: 'response-error-link-closed' }

const texts: Texts = {
  ...formTexts,
  'arrival.invalid': 'response-error-time',
  'departure.invalid': 'response-error-time',
  'beds.required': 'response-error-beds',
  'bedCount.required': 'response-error-bed-count',
  'bedCount.invalid': 'response-error-bed-count',
  'bedCount.tooLarge': 'response-error-bed-count-too-large',
  'car.required': 'response-error-car',
  'freeSeats.required': 'response-error-free-seats',
  'freeSeats.invalid': 'response-error-free-seats',
  'comment.tooLong': 'response-error-comment-too-long',
  'gathering.begun': 'response-error-begun',
  'gathering.deadlinePassed': 'response-error-deadline-passed',
  'gathering.ended': 'invitation-state-ended',
  'gathering.cancelled': 'invitation-state-cancelled',
  'gathering.takenOut': 'invitation-closed-taken-out-title',
}

export function orderText(oneDay: boolean): string {
  return oneDay ? 'response-error-departure-before-arrival-one-day' : 'response-error-departure-before-arrival'
}

export function responseTexts(oneDay: boolean): Texts {
  return { ...texts, 'departure.beforeArrival': orderText(oneDay) }
}
