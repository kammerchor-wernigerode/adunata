import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { refusalsOf, schemaResolver } from './schemaCheck'

const schema = z.object({
  name: z.string().min(1).max(3).regex(/^[^\t]*$/),
  day: z.iso.date(),
  note: z.string().max(3).nullish(),
  places: z.array(z.string().min(1).max(3)).min(1).max(2),
  beds: z.int().min(1).max(20).nullish(),
  seats: z.int().min(0).max(8).nullish(),
})

const accepted = { name: 'abc', day: '2027-03-14', note: '', places: ['a'], beds: 1, seats: 0 }
const outOfRange = { beds: 'tooLarge' } as const

describe('refusals of a schema', () => {
  it.each([
    ['an empty text', { name: '' }, 'name', 'required'],
    ['a blank text', { name: ' \n' }, 'name', 'required'],
    ['an empty day', { day: '' }, 'day', 'required'],
    ['a missing value', { name: undefined }, 'name', 'required'],
    ['a text that is too long', { name: 'abcd' }, 'name', 'tooLong'],
    ['a list that is too long', { places: ['a', 'b', 'c'] }, 'places', 'tooMany'],
    ['an empty list', { places: [] }, 'places', 'required'],
    ['a number above a range with a code of its own', { beds: 21 }, 'beds', 'tooLarge'],
    ['a number below a range with a code of its own', { beds: 0 }, 'beds', 'tooLarge'],
    ['a number outside any other range', { seats: 9 }, 'seats', 'invalid'],
    ['a text against its pattern', { name: 'a\tb' }, 'name', 'invalid'],
    ['an entry of a list that is too long', { places: ['a', 'abcd'] }, 'places', 'tooLong'],
  ])('%s', (_, values, field, code) => {
    expect(refusalsOf(schema, { ...accepted, ...values }, outOfRange)).toEqual([{ field, code }])
  })

  it('drops the white space that the server drops before it counts', () => {
    expect(refusalsOf(schema, { ...accepted, name: ' abc\u0085', places: ['\u0085abc'] })).toEqual([])
    expect(refusalsOf(schema, { ...accepted, name: 'abc\uFEFF' })).toEqual([{ field: 'name', code: 'tooLong' }])
  })

  it('names one field once with its first refusal', () => {
    expect(refusalsOf(schema, { ...accepted, name: 'ab\tcd' })).toEqual([{ field: 'name', code: 'tooLong' }])
  })
})

describe('resolver of a schema', () => {
  const check = schemaResolver<typeof accepted>(schema, ({ field, code }, { name }) => `${field} ${code} ${name}`)
  const options = { fields: {}, shouldUseNativeValidation: false }

  it('hands on the values without white space at their ends', async () => {
    expect(await check({ ...accepted, name: ' abc ' }, undefined, options)).toEqual({ values: accepted, errors: {} })
  })

  it('puts the refusal of an entry at the field of its list', async () => {
    const { errors } = await check({ ...accepted, places: ['a', 'abcd'] }, undefined, options)
    expect(errors).toEqual({ places: { type: 'too_big', message: 'places tooLong abc' } })
  })

  it('names the refusal of the entries that the server names first', async () => {
    const strict = z.object({ places: z.array(z.string().min(1).max(3).regex(/^[^\t]*$/)) })
    const { errors } = await schemaResolver<{ places: string[] }>(strict, ({ code }) => code)({ places: ['a\tb', 'abcd'] }, undefined, options)
    expect(errors.places?.message).toBe('tooLong')
  })
})
