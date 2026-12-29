import { expect, it } from 'vitest'
import { judge } from './check-advisories.mjs'

const today = '2027-01-15'
const found = [{ id: 'GHSA-aaaa-aaaa-aaaa', severity: 'high', title: 'Fault', packages: new Set(['left']) }]
const matching = { id: 'GHSA-aaaa-aaaa-aaaa', reason: 'No fix yet', expires: '2027-02-01' }
const unmatched = { id: 'GHSA-bbbb-bbbb-bbbb', reason: 'No fix yet', expires: '2027-02-01' }

it('ignores stale, expired and malformed exceptions that match no advisory of a release', () => {
  const expired = { ...unmatched, expires: '2027-01-01' }
  const malformed = { id: 'GHSA-cccc-cccc-cccc' }
  expect(judge(found, [matching, unmatched, expired, malformed], today, '--release')).toEqual({ failures: [], stale: [] })
})

it('reports an exception that matches no advisory on main', () => {
  expect(judge(found, [matching, unmatched], today, '')).toEqual({
    failures: [],
    stale: ['exception for GHSA-bbbb-bbbb-bbbb matches no advisory, remove it from audit-exceptions.json'],
  })
})

it('refuses an expired or malformed exception that matches an advisory of a release', () => {
  expect(judge(found, [{ ...matching, expires: '2027-01-01' }], today, '--release').failures)
    .toEqual(['exception for GHSA-aaaa-aaaa-aaaa expired on 2027-01-01'])
  expect(judge(found, [{ id: matching.id }], today, '--release').failures)
    .toEqual(['exception for GHSA-aaaa-aaaa-aaaa needs a reason and an expiry date as YYYY-MM-DD'])
})
