import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { forgetAction, ownSignShownLongEnough, shownLongEnough, startAction, useActions } from './actionStore'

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

  it('ends a fast action at once while the sign of another one shows', async () => {
    startAction('download')
    await vi.advanceTimersByTimeAsync(200)
    const end = startAction('resend')
    await vi.advanceTimersByTimeAsync(900)
    expect(signShows('download')).toBe(true)
    void ownSignShownLongEnough('resend').then(() => end?.({ id: 'error-unexpected' }))
    await vi.advanceTimersByTimeAsync(0)
    expect(stateOf('resend')).toEqual({ running: false, failure: { id: 'error-unexpected' } })
  })

  it('shows no new sign for an action whose answer is held back for the sign of another one', async () => {
    const signs: boolean[] = []
    startAction('download')
    await vi.advanceTimersByTimeAsync(200)
    const end = startAction('resend')
    onTestFinished(useActions.subscribe(() => signs.push(signShows('resend'))))
    await vi.advanceTimersByTimeAsync(900)
    void shownLongEnough().then(() => end?.())
    await vi.advanceTimersByTimeAsync(2000)
    expect(stateOf('resend')).toBeUndefined()
    expect(signs).not.toContain(true)
  })

  it.each([
    ['any sign', shownLongEnough],
    ['its own sign', () => ownSignShownLongEnough('download')],
  ])('shows the sign of an action that still runs once the answer of another one is no longer held back for %s', async (_, held) => {
    startAction('download')
    await vi.advanceTimersByTimeAsync(200)
    startAction('resend')
    await vi.advanceTimersByTimeAsync(900)
    void held()
    await vi.advanceTimersByTimeAsync(399)
    expect(signShows('resend')).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(signShows('resend')).toBe(true)
  })

  it('leaves a later action with the same key alone when a forgotten one ends', () => {
    const endFirst = startAction('save', 'first')
    forgetAction('save')
    startAction('save', 'second')
    endFirst?.({ id: 'error-unexpected' })
    expect(stateOf('save')).toMatchObject({ running: true, pressedId: 'second' })
  })
})
