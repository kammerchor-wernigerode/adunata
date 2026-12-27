// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import type { Choice } from './ChoiceStep'
import { forgetChoicesInMemory, storeChoice, storedChoice } from './storedChoices'

const choice: Choice = { ticked: ['3'], search: 'ada', view: 'selected' }

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
  forgetChoicesInMemory()
})

it.each([
  ['unreadable', '{'],
  ['a list', '[]'],
  ['without ticks', '{"search":"","view":"all"}'],
  ['with ticks that are no text', '{"ticked":[3],"search":"","view":"all"}'],
  ['with an unknown view', '{"ticked":[],"search":"","view":"some"}'],
])('takes a stored value that is %s for no choice', (_, value) => {
  storeChoice('entry', choice)
  sessionStorage.setItem(sessionStorage.key(0)!, value)
  forgetChoicesInMemory()
  expect(storedChoice('entry')).toBeUndefined()
})

it('keeps a change while the session storage throws', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  expect(storedChoice('entry')).toBeUndefined()
  storeChoice('entry', choice)
  expect(storedChoice('entry')).toEqual(choice)
})

it('reports whether the session storage took the choice, which decides about the fallback to the history', () => {
  expect(storeChoice('entry', choice)).toBe(true)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  expect(storeChoice('entry', choice)).toBe(false)
})

it('brings back no older choice on a reload after a change that the session storage refused', () => {
  storeChoice('entry', choice)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  storeChoice('entry', { ...choice, ticked: [] })
  forgetChoicesInMemory()
  expect(storedChoice('entry')).toBeUndefined()
})
