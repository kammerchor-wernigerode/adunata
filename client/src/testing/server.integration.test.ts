// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { failOnIsoDates, failOnUnhandledRequests, setupApiServer } from './server'

setupApiServer()

describe('API server', () => {
  it('reports a request without a handler', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await fetch('http://localhost/api/unhandled').catch(() => undefined)
      expect(failOnUnhandledRequests).toThrow('GET http://localhost/api/unhandled')
    } finally {
      consoleError.mockRestore()
    }
  })
})

describe('dates in ISO form', () => {
  it('reports one that the page shows', () => {
    document.body.innerHTML = '<p>changed by the member on 2026-12-16 18:04:27</p>'
    try {
      expect(failOnIsoDates).toThrow('changed by the member on 2026-12-16 18:04:27')
    } finally {
      document.body.innerHTML = ''
    }
  })

  it('accepts one in the value of a field and in an attribute', () => {
    document.body.innerHTML =
      '<input type="date" min="2026-12-01" value="2026-12-16"><textarea>2026-12-16</textarea><time datetime="2026-12-16T18:04">Dec 16, 2026</time>'
    expect(failOnIsoDates).not.toThrow()
  })
})
