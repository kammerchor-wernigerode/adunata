import { expect, it } from 'vitest'
import { matchingExceptions, problems } from './check-advisories.mjs'

const today = '2027-01-15'
const found = [{ id: 'GHSA-aaaa-aaaa-aaaa', severity: 'high', title: 'Fault', packages: new Set(['left']) }]

function problemsOfRelease(exceptions) {
  return problems(found, matchingExceptions(found, exceptions), today)
}

it('ignores stale, expired and malformed exceptions that match no advisory of a release', () => {
  const matching = { id: 'GHSA-aaaa-aaaa-aaaa', reason: 'No fix yet', expires: '2027-02-01' }
  const expired = { id: 'GHSA-bbbb-bbbb-bbbb', reason: 'No fix yet', expires: '2027-01-01' }
  const malformed = { id: 'GHSA-cccc-cccc-cccc' }
  expect(problemsOfRelease([matching, expired, malformed])).toEqual([])
})

it('refuses an expired or malformed exception that matches an advisory of a release', () => {
  expect(problemsOfRelease([{ id: 'GHSA-aaaa-aaaa-aaaa', reason: 'No fix yet', expires: '2027-01-01' }]))
    .toEqual(['exception for GHSA-aaaa-aaaa-aaaa expired on 2027-01-01'])
  expect(problemsOfRelease([{ id: 'GHSA-aaaa-aaaa-aaaa' }]))
    .toEqual(['exception for GHSA-aaaa-aaaa-aaaa needs a reason and an expiry date as YYYY-MM-DD'])
})
