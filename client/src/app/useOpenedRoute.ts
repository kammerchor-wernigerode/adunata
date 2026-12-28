import { useRouter, useRouterState } from '@tanstack/react-router'

export function useOpenedRoute() {
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [, params, route] = router.getMatchedRoutes(pathname)
  return route && !('**' in params) ? { pathname, params, route } : undefined
}
