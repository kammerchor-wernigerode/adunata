import { describe, expect, it } from 'vitest'
import type { InvitationStatus, OverviewRow } from '@/api/generated/model'
import { sentenceParts, staffingOf } from './staffingCounts'

function row(status: InvitationStatus, sectionId: number | null): OverviewRow {
  return { invitationId: 1, firstName: 'Anna', lastName: 'Becker', status, sectionId } as OverviewRow
}

describe('staffingOf', () => {
  it('counts the members of a section per status', () => {
    const rows = [row('accepted', 1), row('pending', 1), row('pending', 1), row('declined', 2), row('tentative', null)]
    expect(staffingOf(rows, '1')).toEqual({ total: 3, accepted: 1, tentative: 0, declined: 0, pending: 2 })
    expect(staffingOf(rows, 'none')).toEqual({ total: 1, accepted: 0, tentative: 1, declined: 0, pending: 0 })
  })
})

describe('sentenceParts', () => {
  it('names every part', () => {
    expect(sentenceParts({ total: 12, accepted: 3, tentative: 2, declined: 2, pending: 5 })).toEqual(['accepted', 'tentative', 'declined', 'pending'])
  })

  it('leaves out parts with zero except the first', () => {
    expect(sentenceParts({ total: 4, accepted: 0, tentative: 0, declined: 1, pending: 3 })).toEqual(['accepted', 'declined', 'pending'])
  })

  it('names nothing for a section without members', () => {
    expect(sentenceParts({ total: 0, accepted: 0, tentative: 0, declined: 0, pending: 0 })).toEqual([])
  })
})
