import type { ErrorCode } from '@/api/generated/model'
import { formTexts, type Texts } from '@/lib/refusal'
import type { GatheringProblem } from './gatheringProblems'

const ownCodeTexts: Record<Exclude<GatheringProblem['code'], ErrorCode>, string> = {
  incomplete: 'error-time-incomplete',
  notAfterStartInZones: 'error-end-not-after-start-zones',
}

export const gatheringTexts: Texts = {
  ...formTexts,
  ...ownCodeTexts,
  gone: 'error-gathering-gone',
  'places.required': 'error-places-required',
  'places.tooLong': 'error-places-too-long',
  'lastDay.invalid': 'error-last-day-invalid',
  'responseDeadlineDays.invalid': 'error-deadline-invalid',
  'startTime.timeRequired': 'error-start-time-missing',
  'endTime.timeRequired': 'error-end-time-missing',
}
