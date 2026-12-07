import type { FieldError as ServerFieldError } from '@/api/generated/model'
import type { Translate } from '@/l10n/translate'

const placeMessages: Partial<Record<ServerFieldError['code'], string>> = {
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

/** The text for a field of the gathering form that the server refused. */
export function message(translate: Translate, error: ServerFieldError): string {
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
    default:
      return translate('error-unexpected')
  }
}
