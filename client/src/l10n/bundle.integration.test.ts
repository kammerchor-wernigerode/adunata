import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createBundle, formatMessage, type Locale } from './bundle'

function format(locale: Locale, id: string, count: number | string): string {
  const catalog = readFileSync(new URL(`../../../server/locales/${locale}.ftl`, import.meta.url), 'utf8')
  return formatMessage([createBundle(locale, catalog)], id, { count, name: 'Sophie' })
}

function beds(locale: Locale, count: number): string {
  return format(locale, 'overview-beds-need', count)
}

describe('catalog served by the server', () => {
  it('renders English plural forms', () => {
    expect([0, 1, 2].map((count) => beds('en', count))).toEqual(['needs 0 beds', 'needs one bed', 'needs 2 beds'])
  })

  it('renders German plural forms', () => {
    expect([0, 1, 2].map((count) => beds('de', count))).toEqual([
      'braucht 0 Betten',
      'braucht ein Bett',
      'braucht 2 Betten',
    ])
  })

  it('repeats the verb of a button in its confirmation', () => {
    expect(format('de', 'invitation-revoked', '')).toContain('widerrufen')
    expect(format('de', 'invitation-resent', '')).toContain('neu gesendet')
    expect(format('en', 'invitation-revoked', '')).toContain('revoked')
    expect(format('en', 'invitation-resent', '')).toContain('resent')
  })

  it('counts gatherings in English', () => {
    expect([1, 2].map((count) => format('en', 'gatherings-count', count))).toEqual(['1 gathering', '2 gatherings'])
  })

  it('counts gatherings in German', () => {
    expect([1, 2].map((count) => format('de', 'gatherings-count', count))).toEqual(['1 Treffen', '2 Treffen'])
  })
})
