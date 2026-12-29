import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetAction, shownLongEnough, startAction, useActions } from './actionStore'

const stateOf = (key: string) => useActions.getState()[key]
const signShows = (key: string) => stateOf(key)?.signSince !== undefined

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  useActions.setState({}, true)
  vi.useRealTimers()
})

describe('state of an action', () => {
  it('starts only one action for two presses in the same tick', () => {
    expect(startAction('save', 'first')).toBeDefined()
    expect(startAction('save', 'second')).toBeUndefined()
    expect(stateOf('save')?.pressedId).toBe('first')
  })

  it('shows no sign and holds nothing back when the answer comes after 900 ms', async () => {
    const end = startAction('save')
    await vi.advanceTimersByTimeAsync(900)
    await shownLongEnough()
    end?.()
    await vi.advanceTimersByTimeAsync(1000)
    expect(stateOf('save')).toBeUndefined()
  })

  it('holds an answer after 1100 ms back until the sign has shown for 500 ms', async () => {
    const released = vi.fn<() => void>()
    startAction('save')
    await vi.advanceTimersByTimeAsync(999)
    expect(signShows('save')).toBe(false)
    await vi.advanceTimersByTimeAsync(101)
    expect(signShows('save')).toBe(true)
    void shownLongEnough().then(released)
    await vi.advanceTimersByTimeAsync(399)
    expect(released).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(released).toHaveBeenCalledOnce()
  })

  it('leaves a later action with the same key alone when a forgotten one ends', () => {
    const endFirst = startAction('save', 'first')
    forgetAction('save')
    startAction('save', 'second')
    endFirst?.({ id: 'error-unexpected' })
    expect(stateOf('save')).toMatchObject({ running: true, pressedId: 'second' })
  })
})
