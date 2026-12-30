import { useQueries } from '@tanstack/react-query'
import { useRouterState } from '@tanstack/react-router'
import { useState } from 'react'
import { useFrame } from '@/app/frame'
import { useOpenedRoute } from '@/app/useOpenedRoute'
import { useTranslate } from '@/l10n/translate'

function comparablePath(pathname: string | undefined) {
  return pathname?.replace(/\/+$/, '').toLowerCase()
}

function pathOfLoaded(match: { status: string; pathname: string } | undefined) {
  return match?.status === 'pending' ? undefined : match?.pathname
}

function useOpenedPage() {
  const opened = useOpenedRoute()
  const shown = useRouterState({ select: ({ matches }) => pathOfLoaded(matches.at(-1)) })
  const page = comparablePath(opened?.pathname)
  return {
    page,
    steps: opened?.route.options.staticData?.steps ?? [],
    params: opened?.params ?? {},
    isShown: comparablePath(shown) === page,
  }
}

function useLastNames(shownPage: string | undefined, loaded: (string | undefined)[]) {
  const [last, setLast] = useState({ page: shownPage, names: loaded })
  const isSamePage = shownPage !== undefined && last.page === shownPage
  const names = isSamePage ? loaded.map((name, index) => name ?? last.names[index]) : loaded
  if (last.page !== shownPage || names.some((name, index) => name !== last.names[index])) setLast({ page: shownPage, names })
  return names
}

export function useBreadcrumbs() {
  const translate = useTranslate()
  const failed = useFrame()?.failed
  const { page, steps, params, isShown } = useOpenedPage()
  const showsPage = isShown && !failed
  const answers = useQueries({ queries: steps.flatMap((step) => step.name?.(params) ?? []) })
  const names = useLastNames(
    showsPage ? page : undefined,
    answers.map(({ data }) => data),
  )
  const named = steps.filter((step) => step.name)
  return steps.flatMap((step, index) => {
    const isPageItself = index === steps.length - 1
    if (isPageItself && !showsPage) return []
    const name = names[named.indexOf(step)]
    if (step.name && name === undefined) return []
    const label = step.text ? translate(step.text, name === undefined ? undefined : { name }) : name
    return [{ to: step.to, params, label, isPageItself }]
  })
}
