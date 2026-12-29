import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { emulateMedia } from '@/testing/media'

export function emulateCoarsePointer() {
  emulateMedia('(pointer: coarse)')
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
