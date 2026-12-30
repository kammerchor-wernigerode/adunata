import type { AnyRoute, AnyRouter } from '@tanstack/react-router'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { browserStorage, followOtherTabs } from '@/lib/browserStorage'
import { parsedUrl } from '@/lib/parsedUrl'

type Matching = Pick<AnyRouter, 'getMatchedRoutes' | 'options'>
type Search = Record<string, unknown>
type SearchCheck = (given: Search) => Search

export const usePageAfterSignIn = create<{ address: string }>()(
  persist(() => ({ address: '' }), {
    name: 'adunata.page-after-sign-in',
    storage: browserStorage(() => localStorage, { parse: (address) => ({ address }), format: ({ address }) => address }),
  }),
)
followOtherTabs(usePageAfterSignIn)

function organizerAddress(router: Matching, address: string): string | undefined {
  const url = parsedUrl(address, window.location.origin)
  if (url?.origin !== window.location.origin || !isOrganizerPage(router, url.pathname)) return undefined
  const [routes, params] = router.getMatchedRoutes(url.pathname)
  if (!Object.values(params).every((id) => /^\d+$/.test(id))) return undefined
  return url.pathname + knownSearch(router, routes, url.search)
}

function knownSearch({ options }: Matching, routes: readonly AnyRoute[], searchStr: string): string {
  const given: Search = options.parseSearch(searchStr)
  const known = routes.flatMap((route) => Object.entries((route.options.validateSearch as SearchCheck | undefined)?.(given) ?? {}))
  return options.stringifySearch(Object.fromEntries(known))
}

export function isOrganizerPage(router: Matching, pathname: string): boolean {
  const [routes, , found] = router.getMatchedRoutes(pathname)
  return Boolean(found) && routes.some(({ id }) => id === '/_organizer')
}

export function rememberPage(router: Matching, { pathname, searchStr }: { pathname: string; searchStr: string }) {
  const address = organizerAddress(router, pathname + searchStr)
  if (address) usePageAfterSignIn.setState({ address })
}

export function rememberedPage(router: Matching): string | undefined {
  return organizerAddress(router, usePageAfterSignIn.getState().address)
}

export function forgetPage() {
  usePageAfterSignIn.setState({ address: '' })
}
