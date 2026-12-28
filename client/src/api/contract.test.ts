import { describe, expect, it } from 'vitest'
import { AddMemberBody, AddSectionBody, AnswerBody, CreateGatheringBody, CreateProjectBody } from './generated/api.zod'
import type { ResponseValues } from './generated/model'

const valid: ResponseValues = {
  status: 'accepted',
  arrival: '2027-03-14T18:00',
  departure: null,
  beds: 'offer',
  bedCount: 2,
  car: 'drive',
  freeSeats: 3,
  comment: null,
}

const text = (length: number) => 'x'.repeat(length)
const list = (length: number) => Array.from({ length }, () => 'x')

describe('generated contract', () => {
  it('accepts a complete response', () => {
    expect(AnswerBody.safeParse(valid).success).toBe(true)
  })

  it('accepts missing optional values', () => {
    expect(AnswerBody.safeParse({ status: 'declined' }).success).toBe(true)
  })

  it('rejects a value outside the enum', () => {
    expect(AnswerBody.safeParse({ ...valid, status: 'maybe' }).success).toBe(false)
  })

  it('rejects a fractional or out-of-range bed count', () => {
    expect(AnswerBody.safeParse({ ...valid, bedCount: 1.5 }).success).toBe(false)
    expect(AnswerBody.safeParse({ ...valid, bedCount: 21 }).success).toBe(false)
  })

  it('accepts the three car answers and rejects any other', () => {
    for (const car of ['drive', 'none', 'ride']) expect(AnswerBody.safeParse({ ...valid, car }).success).toBe(true)
    expect(AnswerBody.safeParse({ ...valid, car: true }).success).toBe(false)
    expect(AnswerBody.safeParse({ ...valid, car: 'bus' }).success).toBe(false)
  })

  it('rejects free seats outside 0 to 8', () => {
    expect(AnswerBody.safeParse({ ...valid, freeSeats: 0 }).success).toBe(true)
    expect(AnswerBody.safeParse({ ...valid, freeSeats: 9 }).success).toBe(false)
    expect(AnswerBody.safeParse({ ...valid, freeSeats: -1 }).success).toBe(false)
  })

  const gathering = { title: 'Rehearsal', places: ['Wernigerode'], start: { date: '2027-03-12' }, end: { date: '2027-03-14' } }
  const member = { firstName: 'Clara', lastName: 'Schumann', mail: 'clara@example.org', language: 'de' }

  it.each([
    ['title of a gathering', CreateGatheringBody, gathering, 'title', text, 200],
    ['place of a gathering', CreateGatheringBody, gathering, 'places', (length: number) => [text(length)], 200],
    ['places of a gathering', CreateGatheringBody, gathering, 'places', list, 20],
    ['description of a gathering', CreateGatheringBody, gathering, 'description', text, 5000],
    ['first name', AddMemberBody, member, 'firstName', text, 100],
    ['last name', AddMemberBody, member, 'lastName', text, 100],
    ['mail address', AddMemberBody, member, 'mail', text, 254],
    ['name of a project', CreateProjectBody, { name: 'Passion' }, 'name', text, 100],
    ['description of a project', CreateProjectBody, { name: 'Passion' }, 'description', text, 2000],
    ['name of a section', AddSectionBody, { name: 'Alto' }, 'name', text, 100],
    ['comment of a response', AnswerBody, valid, 'comment', text, 2000],
  ])('holds the limit of the %s', (_, schema, body, field, value, limit) => {
    expect(schema.safeParse({ ...body, [field]: value(limit) }).success).toBe(true)
    expect(schema.safeParse({ ...body, [field]: value(limit + 1) }).success).toBe(false)
  })

  it('counts a character outside the Basic Multilingual Plane as one, as the server does', () => {
    expect(CreateProjectBody.safeParse({ name: '\u{1d11e}'.repeat(100) }).success).toBe(true)
    expect(CreateProjectBody.safeParse({ name: '\u{1d11e}'.repeat(101) }).success).toBe(false)
  })
})
