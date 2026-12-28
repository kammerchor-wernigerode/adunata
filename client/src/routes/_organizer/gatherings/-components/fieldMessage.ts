import type { GatheringProblem } from './gatheringProblems'
import type { Translate } from '@/l10n/translate'

const placeMessages: Partial<Record<GatheringProblem['code'], string>> = {
  required: 'error-places-required',
  tooLong: 'error-places-too-long',
  comma: 'error-places-comma',
  duplicate: 'error-places-duplicate',
  tooMany: 'error-places-too-many',
}

const invalidMessages: Partial<Record<string, string>> = {
  lastDay: 'error-last-day-invalid',
  responseDeadlineDays: 'error-deadline-invalid',
}

export function message(translate: Translate, error: GatheringProblem): string {
  const placeMessage = error.field === 'places' ? placeMessages[error.code] : undefined
  if (placeMessage) return translate(placeMessage)
  switch (error.code) {
    case 'required':
      return translate('error-field-required')
    case 'tooLong':
      return translate('error-field-too-long')
    case 'beforeFirstDay':
      return translate('error-last-day-before-first-day')
    case 'firstDayInPast':
      return translate('error-first-day-in-past')
    case 'ended':
      return translate('error-gathering-ended')
    case 'invalid':
      return translate(invalidMessages[error.field] ?? 'error-invalid')
    case 'deadlineInPast':
      return translate('error-deadline-in-past')
    case 'timeRequired':
      return translate(error.field === 'startTime' ? 'error-start-time-missing' : 'error-end-time-missing')
    case 'incomplete':
      return translate('error-time-incomplete')
    case 'notAfterStart':
      return translate('error-end-not-after-start')
    case 'notAfterStartInZones':
      return translate('error-end-not-after-start-zones')
    case 'unknownTimeZone':
      return translate('error-time-zone-unknown')
    default:
      return translate('error-unexpected')
  }
}
