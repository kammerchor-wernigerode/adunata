import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { onTestFinished, vi } from 'vitest'

export function emulateCoarsePointer() {
  const matchMedia = window.matchMedia
  const spy = vi.spyOn(window, 'matchMedia').mockImplementation((media) => Object.assign(matchMedia(media), { matches: media === '(pointer: coarse)' }))
  onTestFinished(() => spy.mockRestore())
}

export async function openSelect(trigger: HTMLElement) {
  await userEvent.click(trigger)
  return within(await screen.findByRole('listbox'))
}

export async function chooseOption(trigger: HTMLElement, name: string) {
  await userEvent.click((await openSelect(trigger)).getByRole('option', { name }))
}

export async function chooseToday(label: string) {
  await userEvent.click(await screen.findByLabelText(label))
  await userEvent.click(within(await screen.findByRole('grid', { name: label })).getByRole('button', { name: /^Today/ }))
}
