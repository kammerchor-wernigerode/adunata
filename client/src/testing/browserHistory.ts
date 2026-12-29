import { createBrowserHistory } from '@tanstack/react-router'
import { cleanup } from '@testing-library/react'
import { onTestFinished, vi } from 'vitest'
import { forgetChoicesInMemory } from '@/participation/invite/storedChoices'
import { forgetHistoryWrites } from '@/participation/invite/useChoice'
import { forgetSends } from '@/participation/invite/useInvitationSend'
import { renderApp } from './app'

function renderOnBrowserHistory() {
  forgetHistoryWrites()
  const history = createBrowserHistory()
  onTestFinished(() => history.destroy())
  return renderApp(history)
}

export function renderInBrowser(path: string) {
  window.history.pushState(null, '', path)
  onTestFinished(() => window.history.replaceState(null, '', '/'))
  return renderOnBrowserHistory()
}

export function reloadInBrowser({ router }: ReturnType<typeof renderApp>) {
  cleanup()
  router.history.destroy()
  forgetChoicesInMemory()
  forgetSends()
  return renderOnBrowserHistory()
}

export function refuseBrowserStorage() {
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('refused')
  })
  onTestFinished(() => setItem.mockRestore())
}
