import { useQueries } from '@tanstack/react-query'
import { useRouter, useRouterState } from '@tanstack/react-router'
import { useFrame } from '@/app/frame'
import { useTranslate } from '@/l10n/translate'

function withoutTrailingSlash(pathname: string | undefined) {
  return pathname?.replace(/\/+$/, '')
}

function useOpenedPage() {
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const shown = useRouterState({ select: (state) => state.matches.at(-1)?.pathname })
  const [, params, route] = router.getMatchedRoutes(pathname)
  const steps = '**' in params ? undefined : route?.options.staticData?.steps
  return { steps: steps ?? [], params, isShown: withoutTrailingSlash(shown) === withoutTrailingSlash(pathname) }
}

export function useBreadcrumbs() {
  const translate = useTranslate()
  const failed = useFrame()?.failed
  const { steps, params, isShown } = useOpenedPage()
  const names = useQueries({ queries: steps.flatMap((step) => step.name?.(params) ?? []) })
  const named = steps.filter((step) => step.name)
  return steps.flatMap((step, index) => {
    const isPageItself = index === steps.length - 1
    if (isPageItself && (failed || !isShown)) return []
    const name = names[named.indexOf(step)]?.data
    if (step.name && name === undefined) return []
    const label = step.text ? translate(step.text, name === undefined ? undefined : { name }) : name
    return [{ to: step.to, params, label, isPageItself }]
  })
}
