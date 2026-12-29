// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reloadStores } from '@/testing/stores'
import { foldGroup, useLineUpGroups } from './lineUpStorage'

const key = 'adunata.line-up-open'

function refuse(method: 'getItem' | 'setItem') {
  return vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new Error('refused')
  })
}

function choices() {
  return useLineUpGroups.getState().choices
}

function storeInAnotherTab(stored: string) {
  localStorage.setItem(key, stored)
  window.dispatchEvent(new StorageEvent('storage', { key }))
}

describe('stored folds of the line-up', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadStores()
  })
  afterEach(() => vi.restoreAllMocks())

  it('reads the choice of each group', () => {
    localStorage.setItem(key, '{"2":true,"none":false}')
    reloadStores()
    expect(choices()).toEqual({ 2: true, none: false })
  })

  it.each([undefined, '', 'true', 'null', '[true]', '{"2":"true"}', '{"2":true,"3":1}', '{'])('falls back to no choice for %j', (stored) => {
    if (stored !== undefined) localStorage.setItem(key, stored)
    reloadStores()
    expect(choices()).toEqual({})
  })

  it('reads what it stored under its key', () => {
    foldGroup('2', true)
    expect(localStorage.getItem(key)).toBe('{"2":true}')
    reloadStores()
    expect(choices()).toEqual({ 2: true })
  })

  it('keeps the choices in memory while the storage is blocked', () => {
    refuse('getItem')
    refuse('setItem')
    expect(() => foldGroup('3', false)).not.toThrow()
    expect(choices()).toEqual({ 3: false })
  })

  it('falls back to the choices stored last when the storage can no longer be read', () => {
    foldGroup('2', true)
    refuse('getItem')
    window.dispatchEvent(new StorageEvent('storage', { key }))
    expect(choices()).toEqual({ 2: true })
  })

  it('keeps a refused choice until a write succeeds or another tab stores one', () => {
    foldGroup('2', true)
    const refused = refuse('setItem')
    foldGroup('2', false)
    expect(choices()).toEqual({ 2: false })
    refused.mockRestore()
    foldGroup('4', true)
    expect(localStorage.getItem(key)).toBe('{"2":false,"4":true}')
    storeInAnotherTab('{"5":true}')
    expect(choices()).toEqual({ 5: true })
  })
})
