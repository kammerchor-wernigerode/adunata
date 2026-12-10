import type { QueryClient } from '@tanstack/react-query'
import { createRouter, type RouterHistory } from '@tanstack/react-router'
import { RouteError } from '@/components/RouteError'
import type { PageWidth } from '@/hooks/usePageWidth'
import { onExpiredSession } from '@/lib/expiredSession'
import { routeTree } from './routeTree.gen'

export type RouterContext = { queryClient: QueryClient }

export function createAppRouter(queryClient: QueryClient, history?: RouterHistory) {
  const router = createRouter({ routeTree, history, context: { queryClient }, defaultErrorComponent: RouteError })
  onExpiredSession(queryClient, () => {
    if (router.state.location.pathname !== '/sign-in') void router.navigate({ to: '/sign-in' })
  })
  return router
}

declare module '@tanstack/react-router' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation needs an interface
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }

  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation needs an interface
  interface StaticDataRouteOption {
    width?: PageWidth
  }

  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation needs an interface
  interface HistoryState {
    /** The name of a member, section or project just deleted, which the list it returns to names in its alert. */
    deleted?: string
    /** The name of a section or project just saved, which the page it opens names in its alert. */
    saved?: string
  }
}
