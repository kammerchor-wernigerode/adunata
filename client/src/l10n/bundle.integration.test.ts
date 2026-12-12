import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createBundle, formatMessage, type Locale } from './bundle'

function format(locale: Locale, id: string, count: number | string): string {
  const catalog = readFileSync(new URL(`../../../server/locales/${locale}.ftl`, import.meta.url), 'utf8')
  return formatMessage([createBundle(locale, catalog)], id, { count, name: 'Sophie' })
}

function counted(locale: Locale, id: string): string[] {
  return [1, 3].map((count) => format(locale, id, count))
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
    expect(format('de', 'invitation-resent', '')).toContain('gesendet')
    expect(format('en', 'invitation-revoked', '')).toContain('revoked')
    expect(format('en', 'invitation-resent', '')).toContain('resent')
  })

  it('counts gatherings in English', () => {
    expect([1, 2].map((count) => format('en', 'gatherings-count', count))).toEqual(['1 gathering', '2 gatherings'])
  })

  it('counts gatherings in German', () => {
    expect([1, 2].map((count) => format('de', 'gatherings-count', count))).toEqual(['1 Treffen', '2 Treffen'])
  })

  it('counts members taken out and acceptances that lapse in English', () => {
    expect(counted('en', 'line-up-member-lapse')).toEqual(['One acceptance lapses.', '3 acceptances lapse.'])
    expect(counted('en', 'line-up-removed-lapsing')).toEqual(['is removed, one acceptance lapses', 'is removed, 3 acceptances lapse'])
    expect(counted('en', 'line-up-status-removing')).toEqual(['one is removed', '3 are removed'])
    expect(counted('en', 'line-up-status-lapsing')).toEqual(['one acceptance lapses', '3 acceptances lapse'])
    expect(counted('en', 'line-up-saved-removed')).toEqual(['One was removed.', '3 were removed.'])
    expect(counted('en', 'taken-out-status-removing')).toEqual(['one is taken out', '3 are taken out'])
    expect(counted('en', 'taken-out-saved')).toEqual(['One member of the line-up taken out.', '3 members of the line-up taken out.'])
    expect(counted('en', 'taken-out-saved-back')).toEqual(['One is back at this gathering, not notified yet.', '3 are back at this gathering, not notified yet.'])
  })

  it('counts members taken out and acceptances that lapse in German', () => {
    expect(counted('de', 'line-up-member-lapse')).toEqual(['Eine Zusage verfällt.', '3 Zusagen verfallen.'])
    expect(counted('de', 'line-up-removed-lapsing')).toEqual(['wird herausgenommen, eine Zusage verfällt', 'wird herausgenommen, 3 Zusagen verfallen'])
    expect(counted('de', 'line-up-status-removing')).toEqual(['einer wird herausgenommen', '3 werden herausgenommen'])
    expect(counted('de', 'line-up-status-lapsing')).toEqual(['eine Zusage verfällt', '3 Zusagen verfallen'])
    expect(counted('de', 'line-up-saved-removed')).toEqual(['Einer ist herausgenommen.', '3 sind herausgenommen.'])
    expect(counted('de', 'taken-out-status-removing')).toEqual(['einer wird herausgenommen', '3 werden herausgenommen'])
    expect(counted('de', 'taken-out-saved')).toEqual(['Ein Mitwirkender herausgenommen.', '3 Mitwirkende herausgenommen.'])
    expect(counted('de', 'taken-out-saved-back')).toEqual(['Einer steht wieder an diesem Treffen, noch nicht benachrichtigt.', '3 stehen wieder an diesem Treffen, noch nicht benachrichtigt.'])
  })
})
