import { describe, expect, it } from 'vitest'
import type { OverviewRow } from '@/api/generated/model'
import type { Criteria } from '@/participation/overviewStore'
import { matches, withAvailableSections } from './rows'

const row: OverviewRow = {
  invitationId: 1,
  firstName: 'Clara',
  lastName: 'Kühn',
  sectionId: 7,
  status: 'pending',
  linkActive: true,
  notified: true,
  active: true,
  remindable: true,
  notifiable: false,
  outsideSpan: false,
}
const noFilter: Criteria = { term: '', status: 'all', beds: [], cars: [], sections: [] }

describe('section filters', () => {
  it('passes every row without a section chip', () => {
    expect(matches(row, noFilter)).toBe(true)
  })

  it('adds the rows of each chosen section', () => {
    expect(matches(row, { ...noFilter, sections: ['3', '7'] })).toBe(true)
    expect(matches(row, { ...noFilter, sections: ['3'] })).toBe(false)
  })

  it('matches members without a section to the chip of none', () => {
    expect(matches({ ...row, sectionId: null }, { ...noFilter, sections: ['none'] })).toBe(true)
    expect(matches(row, { ...noFilter, sections: ['none'] })).toBe(false)
  })

  it('narrows with the other groups', () => {
    expect(matches(row, { ...noFilter, status: 'accepted', sections: ['7'] })).toBe(false)
  })
})

describe('available sections', () => {
  it('drops a chosen section that no longer exists and keeps the others', () => {
    const chosen: Criteria = { ...noFilter, sections: ['3', '7', 'none'] }
    expect(withAvailableSections(chosen, [row], [{ id: 7, name: 'Alto' }]).sections).toEqual(['7'])
    expect(withAvailableSections(chosen, [{ ...row, sectionId: null }], [{ id: 7, name: 'Alto' }]).sections).toEqual(['7', 'none'])
  })

  it('drops the choice of members without a section once no section exists', () => {
    expect(withAvailableSections({ ...noFilter, sections: ['none'] }, [{ ...row, sectionId: null }], []).sections).toEqual([])
  })
})
