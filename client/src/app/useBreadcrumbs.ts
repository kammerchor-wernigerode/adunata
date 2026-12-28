import { useQueries } from '@tanstack/react-query'
import { useRouterState } from '@tanstack/react-router'
import { useFrame } from '@/app/frame'
import { useOpenedRoute } from '@/app/useOpenedRoute'
import { useTranslate } from '@/l10n/translate'

function comparablePath(pathname: string | undefined) {
  return pathname?.replace(/\/+$/, '').toLowerCase()
}

function useOpenedPage() {
  const opened = useOpenedRoute()
  const shown = useRouterState({ select: (state) => state.matches.at(-1)?.pathname })
  return {
    steps: opened?.route.options.staticData?.steps ?? [],
    params: opened?.params ?? {},
    isShown: comparablePath(shown) === comparablePath(opened?.pathname),
  }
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
