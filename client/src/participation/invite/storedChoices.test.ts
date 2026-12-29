// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { reloadStores } from '@/testing/stores'
import type { Choice } from './ChoiceStep'
import { clearStoredChoices, storeChoice, storedChoice } from './storedChoices'

const choice: Choice = { ticked: ['3'], search: 'ada', view: 'selected' }

function refuse(method: 'getItem' | 'setItem') {
  return vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new Error('refused')
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
  reloadStores()
})

it.each([
  ['unreadable', '{'],
  ['a list', '[]'],
  ['no choice of an entry', '{"entry":null}'],
  ['without ticks', '{"entry":{"search":"","view":"all"}}'],
  ['with ticks that are no text', '{"entry":{"ticked":[3],"search":"","view":"all"}}'],
  ['with an unknown view', '{"entry":{"ticked":[],"search":"","view":"some"}}'],
])('takes a stored value that is %s for no choice', (_, value) => {
  storeChoice('entry', choice)
  sessionStorage.setItem(sessionStorage.key(0)!, value)
  reloadStores()
  expect(storedChoice('entry')).toBeUndefined()
})

it('keeps a change while the session storage throws', () => {
  refuse('getItem')
  refuse('setItem')
  expect(storedChoice('entry')).toBeUndefined()
  storeChoice('entry', choice)
  expect(storedChoice('entry')).toEqual(choice)
})

it('reports whether the session storage took the choice, which decides about the fallback to the history', () => {
  expect(storeChoice('entry', choice)).toBe(true)
  const refused = refuse('setItem')
  expect(storeChoice('entry', choice)).toBe(false)
  refused.mockRestore()
  expect(storeChoice('entry', choice)).toBe(true)
  reloadStores()
  expect(storedChoice('entry')).toEqual(choice)
})

it('brings back no older choice on a reload after a change that the session storage refused', () => {
  storeChoice('entry', choice)
  refuse('setItem')
  storeChoice('entry', { ...choice, ticked: [] })
  reloadStores()
  expect(storedChoice('entry')).toBeUndefined()
})

it('drops only the older choice of the refused entry and keeps the stored choice of another one on a reload', () => {
  storeChoice('entry', choice)
  storeChoice('other', choice)
  const write = Storage.prototype.setItem.bind(sessionStorage)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
    if (value.includes('too long')) throw new Error('full')
    write(key, value)
  })
  expect(storeChoice('entry', { ...choice, search: 'too long' })).toBe(false)
  expect(storedChoice('entry')?.search).toBe('too long')
  reloadStores()
  expect(storedChoice('entry')).toBeUndefined()
  expect(storedChoice('other')).toEqual(choice)
})

it('leaves nothing behind when the choices are cleared, also no choice stored under the key of an earlier release', () => {
  sessionStorage.setItem('adunata.invite-choice.old', JSON.stringify(choice))
  storeChoice('entry', choice)
  clearStoredChoices()
  expect(storedChoice('entry')).toBeUndefined()
  expect(sessionStorage).toHaveLength(0)
})
