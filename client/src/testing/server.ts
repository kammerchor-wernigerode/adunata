import { cleanup } from '@testing-library/react'
import type { RequestHandler } from 'msw'
import { setupServer, type SetupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, onTestFinished } from 'vitest'
import { cancelRenderedQueries } from './app'

const unhandledRequests: string[] = []

function describeFrame(data: unknown): string {
  const request = (data as { request?: unknown }).request
  return request instanceof Request ? `${request.method} ${request.url}` : String(data)
}

export function failOnUnhandledRequests() {
  const requests = unhandledRequests.splice(0)
  if (requests.length > 0) {
    throw new Error(`Requests without a handler:\n${requests.join('\n')}`)
  }
}

/** Starts an API mock for the tests of a file. A test fails if its page made a request that no handler matched. */
export function setupApiServer(...handlers: RequestHandler[]) {
  const server = setupServer(...handlers)
  beforeAll(() =>
    server.listen({
      onUnhandledFrame: ({ frame, defaults }) => {
        unhandledRequests.push(describeFrame(frame.data))
        defaults.error()
      },
    }),
  )
  afterEach(async () => {
    cleanup()
    await cancelRenderedQueries()
    try {
      failOnUnhandledRequests()
    } finally {
      server.resetHandlers()
    }
  })
  afterAll(() => {
    try {
      failOnUnhandledRequests()
    } finally {
      server.close()
    }
  })
  return server
}

export function recordRequests(server: SetupServer) {
  const requests: string[] = []
  const record = ({ request }: { request: Request }) => {
    requests.push(`${request.method} ${new URL(request.url).pathname}`)
  }
  server.events.on('request:start', record)
  onTestFinished(() => server.events.removeListener('request:start', record))
  return requests
}
