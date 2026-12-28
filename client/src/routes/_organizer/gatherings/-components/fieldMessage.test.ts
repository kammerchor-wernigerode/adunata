import { describe, expect, it } from 'vitest'
import { message } from './fieldMessage'

const translate = (id: string) => id

describe('fieldMessage', () => {
  it('names the last day when the server refuses it', () => {
    expect(message(translate, { field: 'lastDay', code: 'invalid' })).toBe('error-last-day-invalid')
  })

  it('keeps the deadline text for a refused deadline', () => {
    expect(message(translate, { field: 'responseDeadlineDays', code: 'invalid' })).toBe('error-deadline-invalid')
  })

  it('falls back to the general text for another refused field', () => {
    expect(message(translate, { field: 'title', code: 'invalid' })).toBe('error-invalid')
  })

  it('gives the general text for refused places', () => {
    expect(message(translate, { field: 'places', code: 'invalid' })).toBe('error-invalid')
  })

  it('gives the general text for an empty entry of the places', () => {
    expect(message(translate, { field: 'places', code: 'required' })).toBe('error-field-required')
  })

  it('looks up the places per code', () => {
    expect(message(translate, { field: 'places', code: 'comma' })).toBe('error-places-comma')
  })
})
