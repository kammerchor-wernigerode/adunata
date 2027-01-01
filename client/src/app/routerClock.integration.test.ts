// @vitest-environment jsdom
import { createBrowserHistory } from '@tanstack/react-router'
import { http, HttpResponse } from 'msw'
import { expect, it, onTestFinished, vi } from 'vitest'
import { createQueryClient } from '@/lib/queryClient'
import { timeOfPress } from '@/lib/pageClock'
import { setupApiServer } from '@/testing/server'
import { stopClock } from '@/testing/stoppedClock'
import { createAppRouter } from '@/router'

setupApiServer(http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))

it('starts a new second for another link that opens while the page of the first one still loads', async () => {
  stopClock()
  window.history.replaceState(null, '', `/invitation#${'f'.repeat(64)}`)
  onTestFinished(() => window.history.replaceState(null, '', '/'))
  const history = createBrowserHistory()
  onTestFinished(() => history.destroy())
  const router = createAppRouter(createQueryClient(), history)
  const first = router.load()
  const firstPress = timeOfPress()
  vi.setSystemTime(firstPress + 900)
  window.history.pushState(null, '', `#${'e'.repeat(64)}`)
  const second = router.load()
  expect(router.state.resolvedLocation).toBeUndefined()
  expect(timeOfPress()).toBe(firstPress + 900)
  await Promise.all([first, second])
})
