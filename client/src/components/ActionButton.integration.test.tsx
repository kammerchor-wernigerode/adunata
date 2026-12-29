// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Download } from 'lucide-react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ActionState } from '@/hooks/actionStore'
import { reduceMotion } from '@/testing/signs'
import { ActionButton } from './ActionButton'

const running: ActionState = { running: true, pressedId: 'save' }
const shown: ActionState = { ...running, signSince: 0 }

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function show(action: ActionState | undefined, icon = false) {
  const press = vi.fn<() => void>()
  render(
    <>
      <ActionButton id="save" action={action} runningText="running-save" icon={icon && <Download data-testid="icon" />} onClick={press}>
        Save
      </ActionButton>
      <ActionButton id="next" action={action} runningText="running-send">
        Next
      </ActionButton>
    </>,
  )
  return press
}

const spinner = () => document.querySelector('[data-slot=spinner]')
const statuses = () => screen.getAllByRole('status').map((region) => region.textContent)

describe('button of a running action', () => {
  it('locks the pressed button without disabling it and disables the other one', async () => {
    const press = show(running)
    const save = screen.getByRole('button', { name: 'Save' })
    await userEvent.click(save)
    expect(press).not.toHaveBeenCalled()
    expect(save.getAttribute('aria-disabled')).toBe('true')
    expect(save.hasAttribute('disabled')).toBe(false)
    expect(screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled')).toBe(true)
    expect(spinner()).toBeNull()
    expect(statuses()).toEqual(['', ''])
  })

  it('shows and announces the sign only for the pressed button and keeps its name', () => {
    show(shown)
    expect(screen.getByRole('button', { name: 'Save' }).contains(spinner())).toBe(true)
    expect(document.querySelectorAll('[data-slot=spinner]')).toHaveLength(1)
    expect(statuses()).toEqual(['running-save', ''])
  })

  it('puts the spinner in the place of the icon', () => {
    show(shown, true)
    expect(screen.queryByTestId('icon')).toBeNull()
    expect(spinner()?.parentElement?.textContent).toBe('Save')
  })

  it('is named by its running text and has no spinner under reduced motion', () => {
    reduceMotion()
    show(shown)
    expect(screen.getByRole('button', { name: 'running-save' }).id).toBe('save')
    expect(spinner()).toBeNull()
    expect(statuses()).toEqual(['running-save', ''])
  })
})
