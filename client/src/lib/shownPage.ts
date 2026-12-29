import { type AnyRouter, trimPathRight } from '@tanstack/react-router'

export type ShownPage = { pathname: string; search: object }

export function shownPageOf(router: AnyRouter): ShownPage | undefined {
  const { matches } = router.state
  const page = matches.at(-1)
  if (!page || matches.some(({ status }) => status !== 'success')) return undefined
  return { pathname: trimPathRight(page.pathname), search: page.search }
}
