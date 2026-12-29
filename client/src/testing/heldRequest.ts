import { waitFor } from '@testing-library/react'
import { http } from 'msw'
import { expect } from 'vitest'

export function heldRequest(path: string, method: 'get' | 'post' | 'put' | 'patch' | 'delete' = 'get') {
  let release: ((response: Response) => void) | undefined
  let count = 0
  return {
    handler: http[method](path, () => {
      count += 1
      return new Promise<Response>((resolve) => (release = resolve))
    }),
    asked: () => waitFor(() => expect(release).toBeDefined()),
    count: () => count,
    answer: (response: Response) => {
      if (!release) throw new Error(`No request for ${path} has arrived yet`)
      release(response)
    },
  }
}
