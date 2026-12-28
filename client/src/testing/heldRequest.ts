import { waitFor } from '@testing-library/react'
import { http } from 'msw'
import { expect } from 'vitest'

export function heldRequest(path: string) {
  let release: ((response: Response) => void) | undefined
  return {
    handler: http.get(path, () => new Promise<Response>((resolve) => (release = resolve))),
    asked: () => waitFor(() => expect(release).toBeDefined()),
    answer: (response: Response) => {
      if (!release) throw new Error(`No request for ${path} has arrived yet`)
      release(response)
    },
  }
}
