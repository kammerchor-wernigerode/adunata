import { describe, expect, it } from 'vitest'
import { messageOfRefusal } from '@/lib/refusal'
import { gatheringTexts } from './gatheringTexts'

describe('texts of the form of a gathering', () => {
  it.each([
    ['lastDay', 'invalid', 'error-last-day-invalid'],
    ['responseDeadlineDays', 'invalid', 'error-deadline-invalid'],
    ['title', 'invalid', 'error-invalid'],
    ['places', 'invalid', 'error-invalid'],
    ['places', 'required', 'error-field-required'],
    ['places', 'tooLong', 'error-places-too-long'],
    ['title', 'tooLong', 'error-field-too-long'],
    ['startTime', 'timeRequired', 'error-start-time-missing'],
    ['endTime', 'timeRequired', 'error-end-time-missing'],
    ['endTime', 'notAfterStartInZones', 'error-end-not-after-start-zones'],
  ])('names a refusal of %s with %s', (field, code, id) => {
    expect(messageOfRefusal({ field, code }, gatheringTexts)).toEqual({ id })
  })
})
