import { afterEach, describe, expect, it, vi } from 'vitest'
import { problemOf, type SettingName } from './settingValues'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('check of a setting before the request', () => {
  it.each<[SettingName, string]>([
    ['ensembleName', '🎵'.repeat(60)],
    ['contactMail', 'orga@büro.example'],
    ['privacyUrl', 'http://example.org/privacy?lang=de'],
    ['privacyUrl', `https://example.org/${'a'.repeat(1980)}`],
    ['commentDays', '0'],
    ['commentDays', '4294967295'],
    ['responseDays', 'never'],
    ['responseDays', ''],
  ])('accepts %s %s', (name, value) => {
    expect(problemOf(name, value)).toBeUndefined()
  })

  it.each<[SettingName, string, string]>([
    ['ensembleName', 'a'.repeat(61), 'tooLong'],
    ['ensembleName', 'Vocal\u0007Ensemble', 'invalid'],
    ['contactMail', 'orga', 'invalid'],
    ['contactMail', 'orga@', 'invalid'],
    ['contactMail', 'büro@example.org', 'invalid'],
    ['imprintUrl', 'example.org/imprint', 'invalid'],
    ['imprintUrl', 'https:example.org', 'invalid'],
    ['imprintUrl', 'ftp://example.org', 'invalid'],
    ['imprintUrl', `https://example.org/${'a'.repeat(1981)}`, 'tooLong'],
    ['privacyUrl', 'https://example.org/pri\tvacy', 'invalid'],
    ['imprintUrl', 'https://example.org/im\u0007print', 'invalid'],
    ['contactMail', 'orga@exam\u0007ple.org', 'invalid'],
    ['contactMail', 'orga@exam\u200bple.org', 'invalid'],
    ['contactMail', 'orga@exam\u202eple.org', 'invalid'],
    ['contactMail', 'orga\u200b@example.org', 'invalid'],
    ['contactMail', 'orga@example.org\u200b', 'invalid'],
    ['commentDays', '1.5', 'invalid'],
    ['commentDays', '00000000090', 'invalid'],
    ['commentDays', '-1', 'invalid'],
    ['responseDays', '4294967296', 'invalid'],
  ])('refuses %s %s', (name, value, code) => {
    expect(problemOf(name, value)).toBe(code)
  })

  it('checks an address in a supported browser without URL.canParse', () => {
    vi.stubGlobal('URL', class extends URL {
      static override canParse = undefined as never
    })

    expect(() => problemOf('privacyUrl', 'https://example.org/privacy')).not.toThrow()
    expect(problemOf('privacyUrl', 'https://example.org/privacy')).toBeUndefined()
    expect(problemOf('imprintUrl', 'https://[example.org')).toBe('invalid')
  })
})
