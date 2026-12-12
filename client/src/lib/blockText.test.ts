import { describe, expect, it } from 'vitest'
import { blockDays, blockMonths, blockSpan } from '@/lib/blockText'

function block(firstDay: string, lastDay: string, locale: string, joint: string) {
  return { months: blockMonths(firstDay, lastDay, locale), days: blockDays(firstDay, lastDay, locale), span: blockSpan(firstDay, lastDay, locale, joint) }
}

describe('date block', () => {
  it('shows one day', () => {
    expect(block('2027-06-19', '2027-06-19', 'de', 'bis')).toMatchObject({ months: 'Jun', days: '19.' })
    expect(block('2027-06-19', '2027-06-19', 'en', 'to')).toMatchObject({ months: 'Jun', days: '19' })
  })

  it('shows 3 days', () => {
    expect(block('2027-03-12', '2027-03-14', 'de', 'bis')).toEqual({ months: 'Mär', days: '12.–14.', span: '12. bis 14. März' })
    expect(block('2027-03-12', '2027-03-14', 'en', 'to')).toEqual({ months: 'Mar', days: '12–14', span: 'March 12 to 14' })
  })

  it('shows 7 days', () => {
    expect(block('2027-07-05', '2027-07-11', 'de', 'bis')).toEqual({ months: 'Jul', days: '5.–11.', span: '5. bis 11. Juli' })
    expect(block('2027-07-05', '2027-07-11', 'en', 'to')).toEqual({ months: 'Jul', days: '5–11', span: 'July 5 to 11' })
  })

  it('shows 14 days', () => {
    expect(block('2027-07-05', '2027-07-18', 'de', 'bis')).toEqual({ months: 'Jul', days: '5.–18.', span: '5. bis 18. Juli' })
    expect(block('2027-07-05', '2027-07-18', 'en', 'to')).toEqual({ months: 'Jul', days: '5–18', span: 'July 5 to 18' })
  })

  it('shows a span across two months', () => {
    expect(block('2027-11-29', '2027-12-01', 'de', 'bis')).toEqual({ months: 'Nov–Dez', days: '29.–1.', span: '29. November bis 1. Dezember' })
    expect(block('2027-11-29', '2027-12-01', 'en', 'to')).toEqual({ months: 'Nov–Dec', days: '29–1', span: 'November 29 to December 1' })
  })

  it('shows a span across a year without the year', () => {
    expect(block('2025-12-30', '2026-01-02', 'de', 'bis')).toMatchObject({ months: 'Dez–Jan', days: '30.–2.' })
  })
})
