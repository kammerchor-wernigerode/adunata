// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TestLocalization } from '@/l10n/testing'
import { createQueryClient } from '@/lib/queryClient'
import { isLocked, showSignsAtOnce, spinningControls } from '@/testing/signs'
import { DestructiveQuestion } from './DestructiveQuestion'

type Answer = Awaited<ReturnType<Parameters<typeof DestructiveQuestion>[0]['onConfirm']>>

afterEach(cleanup)

type LoadDescription = Parameters<typeof DestructiveQuestion>[0]['loadDescription']

function renderQuestion(texts: { title: string; description?: string; loadDescription?: LoadDescription } = { title: 'Delete Alto?', description: 'Alto has 22 members.' }) {
  const answers: ((answer: Answer) => void)[] = []
  const onConfirm = vi.fn<() => Promise<Answer>>(() => new Promise((resolve) => answers.push(resolve)))
  const queryClient = createQueryClient()
  const element = (props: typeof texts) => (
    <QueryClientProvider client={queryClient}>
      <TestLocalization>
        <DestructiveQuestion label="Delete section" runningText="running-delete" {...props} onConfirm={onConfirm} />
      </TestLocalization>
    </QueryClientProvider>
  )
  const { rerender } = render(element(texts))
  const answer = (value: Answer) => act(async () => answers.pop()!(value))
  return { onConfirm, answer, change: (props: typeof texts) => rerender(element(props)) }
}

const trigger = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Delete section', hidden: true })
const question = () => screen.getByRole('alertdialog')
const back = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Back' })
const confirming = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Delete section' })

const described = (description: string) => screen.getByRole('alertdialog', { name: 'Delete Alto?', description })

async function open() {
  await userEvent.click(trigger())
  await screen.findByRole('alertdialog')
}

describe('question before a destructive action', () => {
  it('asks with its title and description and sends nothing on the press', async () => {
    const { onConfirm } = renderQuestion()
    await open()
    expect(screen.getByRole('alertdialog', { name: 'Delete Alto?', description: 'Alto has 22 members.' })).toBeTruthy()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('has no description without a sentence of consequence', async () => {
    renderQuestion({ title: 'Delete Probe?' })
    await open()
    expect(question().getAttribute('aria-describedby')).toBeNull()
    expect(question().querySelector('[data-slot="alert-dialog-description"]')).toBeNull()
  })

  it('starts on "Back", so a second Enter closes it and sends nothing', async () => {
    const { onConfirm } = renderQuestion()
    trigger().focus()
    await userEvent.keyboard('{Enter}')
    await screen.findByRole('alertdialog')
    await waitFor(() => expect(document.activeElement).toBe(back()))
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('closes on Escape and returns the focus to the button that opened it', async () => {
    const { onConfirm } = renderQuestion()
    await open()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('stays open after a press outside', async () => {
    const { onConfirm } = renderQuestion()
    await open()
    await userEvent.setup({ pointerEventsCheck: 0 }).click(document.querySelector('[data-slot="alert-dialog-overlay"]')!)
    expect(question().getAttribute('data-state')).toBe('open')
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('keeps Tab on its two buttons', async () => {
    renderQuestion()
    await open()
    await waitFor(() => expect(document.activeElement).toBe(back()))
    for (const expected of [confirming(), back(), confirming()]) {
      await userEvent.tab()
      expect(document.activeElement).toBe(expected)
    }
  })

  it('sends one request for two quick presses', async () => {
    const { onConfirm } = renderQuestion()
    await open()
    const button = confirming()
    act(() => {
      button.click()
      button.click()
    })
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('keeps the focus inside and ignores Escape while the request runs, then closes after its success', async () => {
    const { answer } = renderQuestion()
    await open()
    await userEvent.click(confirming())
    expect([back().disabled, isLocked(confirming())]).toEqual([true, true])
    for (const shift of [false, true]) {
      await userEvent.tab({ shift })
      expect(question().contains(document.activeElement)).toBe(true)
    }
    await userEvent.keyboard('{Escape}')
    expect(question().getAttribute('data-state')).toBe('open')
    await answer(true)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('shows a failure inside, returns the focus to the confirming button and forgets it with a new opening', async () => {
    const { answer, onConfirm } = renderQuestion()
    await open()
    await userEvent.click(confirming())
    await answer({ id: 'error-unexpected' })
    expect(question().querySelector('[role="alert"]')!.textContent).toBe('Adunata did not answer. Try again in a moment.')
    expect(confirming().disabled).toBe(false)
    await waitFor(() => expect(document.activeElement).toBe(confirming()))
    await userEvent.click(confirming())
    expect(onConfirm).toHaveBeenCalledTimes(2)
    await answer({ id: 'error-unexpected' })
    await userEvent.click(back())
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await open()
    expect(question().querySelector('[data-slot="alert"]')).toBeNull()
  })

  it('shows the identifier of an error inside Adunata and offers another try', async () => {
    const { answer } = renderQuestion()
    await open()
    await userEvent.click(confirming())
    await answer({ id: 'error-failed', args: { id: 'k3Jx9QmT2vLp7RaB' } })
    expect(question().querySelector('[role="alert"]')!.textContent).toBe('Adunata could not do this. If it happens again, tell the operator the error k3Jx9QmT2vLp7RaB.')
    await waitFor(() => expect(document.activeElement).toBe(confirming()))
  })

  it('puts the focus on "Back" after a refusal without a known reason', async () => {
    const { answer } = renderQuestion()
    await open()
    await userEvent.click(confirming())
    await answer({ id: 'error-not-accepted' })
    await waitFor(() => expect(document.activeElement).toBe(back()))
  })

  it('names a request that throws as one without an answer', async () => {
    const { onConfirm } = renderQuestion()
    onConfirm.mockRejectedValueOnce(new Error('offline'))
    await open()
    await userEvent.click(confirming())
    await waitFor(() => expect(question().querySelector('[role="alert"]')!.textContent).toBe('Adunata did not answer. Try again in a moment.'))
    await waitFor(() => expect(document.activeElement).toBe(confirming()))
  })

  it('shows the reason of a refusal with the focus on "Back" and forgets it with a new opening', async () => {
    const { answer } = renderQuestion()
    await open()
    await userEvent.click(confirming())
    await answer({ id: 'error-section-taken', args: { conflict: 'Alto' } })
    expect(question().querySelector('[role="alert"]')!.textContent).toBe('A section named Alto already exists. Choose another name.')
    await waitFor(() => expect(document.activeElement).toBe(back()))
    await userEvent.click(back())
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await open()
    expect(question().querySelector('[data-slot="alert"]')).toBeNull()
  })

  it('keeps the text it opened with and takes the new one with the next opening', async () => {
    const { change } = renderQuestion()
    await open()
    change({ title: 'Delete Tenor?', description: 'Tenor has one member.' })
    expect(screen.getByRole('alertdialog', { name: 'Delete Alto?', description: 'Alto has 22 members.' })).toBeTruthy()
    await userEvent.click(back())
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await open()
    expect(screen.getByRole('alertdialog', { name: 'Delete Tenor?', description: 'Tenor has one member.' })).toBeTruthy()
  })
})

describe('question without a period to withdraw', () => {
  it('offers only the way back and the confirmation, without a running time', async () => {
    renderQuestion()
    await open()
    expect(within(question()).getAllByRole('button')).toEqual([back(), confirming()])
    expect(screen.getAllByRole('button', { hidden: true })).toHaveLength(3)
    expect(screen.queryByRole('progressbar', { hidden: true })).toBeNull()
    expect(screen.queryByRole('timer', { hidden: true })).toBeNull()
    expect(document.body.textContent).not.toMatch(/second/i)
  })
})

describe('question with a late description', () => {
  type Late = Awaited<ReturnType<NonNullable<LoadDescription>>>

  function renderLateQuestion() {
    const loads: ((late: Late) => void)[] = []
    const rendered = renderQuestion({ title: 'Delete Alto?', description: 'Alto has members.', loadDescription: () => new Promise((resolve) => loads.push(resolve)) })
    return { ...rendered, arrive: (opening: number, late: Late) => act(async () => loads[opening]!(late)) }
  }

  it('shows the late description', async () => {
    const { arrive } = renderLateQuestion()
    await open()
    expect(described('Alto has members.')).toBeTruthy()
    await arrive(0, { description: 'Alto has 22 members.' })
    expect(described('Alto has 22 members.')).toBeTruthy()
  })

  it('ends up without a description when the late one is empty', async () => {
    const { arrive } = renderLateQuestion()
    await open()
    await arrive(0, {})
    expect(question().querySelector('[data-slot="alert-dialog-description"]')).toBeNull()
  })

  it('keeps its text when nothing late is known', async () => {
    const { arrive } = renderLateQuestion()
    await open()
    await arrive(0, undefined)
    expect(described('Alto has members.')).toBeTruthy()
  })

  it('ignores the late description of an earlier opening', async () => {
    const { arrive } = renderLateQuestion()
    await open()
    await userEvent.click(back())
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await open()
    await arrive(0, { description: 'Alto has 21 members.' })
    expect(described('Alto has members.')).toBeTruthy()
    await arrive(1, { description: 'Alto has 22 members.' })
    expect(described('Alto has 22 members.')).toBeTruthy()
  })

  it('ignores a late description after the confirmation, also once the action has failed', async () => {
    const { arrive, answer } = renderLateQuestion()
    await open()
    await userEvent.click(confirming())
    await arrive(0, { description: 'Alto has 22 members.' })
    expect(described('Alto has members.')).toBeTruthy()
    await answer({ id: 'error-unexpected' })
    expect(described('Alto has members.')).toBeTruthy()
  })
})

describe('question whose request runs', () => {
  showSignsAtOnce()

  it('shows the sign on the pressed button and announces it inside the dialog', async () => {
    const { answer } = renderQuestion()
    await open()
    await userEvent.click(confirming())
    await waitFor(() => expect(spinningControls()).toEqual([confirming()]))
    expect(within(question()).getByRole('status').textContent).toBe('Deleting …')
    expect(document.activeElement).toBe(confirming())
    await answer(true)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })
})
