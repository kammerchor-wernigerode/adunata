import { cleanup } from '@testing-library/react'
import { http, type RequestHandler } from 'msw'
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

function shownText(): string {
  if (typeof document === 'undefined') return ''
  const page = document.documentElement.cloneNode(true) as HTMLElement
  page.querySelectorAll('textarea').forEach((field) => field.remove())
  return page.textContent
}

export function failOnIsoDates() {
  const dates = shownText().match(/.{0,40}\d{4}-\d{2}-\d{2}.{0,40}/gs)
  if (dates) {
    throw new Error(`Dates shown in ISO form:\n${dates.join('\n')}`)
  }
}

const askedAheadOfGathering = ['/api/members', '/api/sections', '/api/settings', '/api/gatherings/:id/line-up', '/api/gatherings/:id/overview', '/api/gatherings/:id/invitations']

/** Starts an API mock for the tests of a file. The page of a gathering asks for some data before it knows whether it needs them. They fail unless a test answers them. A test fails if the text of its page holds a date in ISO form when the test ends or if its page made a request that no handler matched. */
export function setupApiServer(...handlers: RequestHandler[]) {
  const server = setupServer(...handlers, ...askedAheadOfGathering.map((path) => http.get(path, () => new Response(null, { status: 404 }))))
  beforeAll(() =>
    server.listen({
      onUnhandledFrame: ({ frame, defaults }) => {
        unhandledRequests.push(describeFrame(frame.data))
        defaults.error()
      },
    }),
  )
  afterEach(async () => {
    try {
      failOnIsoDates()
    } finally {
      cleanup()
      await cancelRenderedQueries()
      try {
        failOnUnhandledRequests()
      } finally {
        server.resetHandlers()
      }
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
