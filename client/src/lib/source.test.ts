import { describe, expect, it } from 'vitest'
import { RequestError } from '@/api/requestError'
import { loadedData, sourceOf } from './source'

type Answer = { status: 200; data: string[] } | { status: 401 | 404; data: undefined }
type Query = { data: Answer | undefined; error: unknown }

const members: Answer = { status: 200, data: ['Anna'] }
const expired: Answer = { status: 401, data: undefined }
const missing: Answer = { status: 404, data: undefined }
const failure = new Error('The API answered with status 500')

describe('source of a query', () => {
  it.each<[string, Query, object]>([
    ['no data yet', { data: undefined, error: null }, { state: 'loading' }],
    ['an expired session', { data: expired, error: null }, { state: 'loading' }],
    ['data', { data: members, error: null }, { state: 'loaded', data: ['Anna'], outOfDate: false }],
    ['data and a failed reload', { data: members, error: failure }, { state: 'loaded', data: ['Anna'], outOfDate: true }],
    ['a failure without data', { data: undefined, error: failure }, { state: 'failed', error: failure }],
    ['a missing record', { data: missing, error: null }, { state: 'failed', error: new RequestError('The API answered with status 404') }],
  ])('reads %s', (_, query, source) => {
    expect(sourceOf(query)).toEqual(source)
  })

  it('fails the page only when no data are there', () => {
    expect(loadedData({ data: members, error: failure })).toEqual(['Anna'])
    expect(() => loadedData({ data: undefined, error: failure })).toThrow(failure)
  })
})
