import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ErrorCode } from '@/api/generated/model'
import { createBundle, type Locale } from '@/l10n/bundle'
import { messageOfRefusal } from './refusal'

const withoutReason = ['error-unexpected', 'error-page-text', 'error-failed', 'error-not-accepted', 'error-not-accepted-in-form']

function catalog(locale: Locale) {
  return createBundle(locale, readFileSync(new URL(`../../../server/locales/${locale}.ftl`, import.meta.url), 'utf8'))
}

describe.each(['de', 'en'] as const)('texts for the reasons of the server in %s', (locale) => {
  const bundle = catalog(locale)

  it.each(Object.values(ErrorCode))('names %s', (code) => {
    const { id } = messageOfRefusal({ field: '', code })
    expect(bundle.hasMessage(id)).toBe(true)
    expect(withoutReason).not.toContain(id)
  })
})
