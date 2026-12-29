import { onTestFinished, vi } from 'vitest'

export function emulateMedia(matching: string) {
  const matchMedia = window.matchMedia
  const spy = vi.spyOn(window, 'matchMedia').mockImplementation((media) => Object.assign(matchMedia(media), { matches: media === matching }))
  onTestFinished(() => spy.mockRestore())
}
