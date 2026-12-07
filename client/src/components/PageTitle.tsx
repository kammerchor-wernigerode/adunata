import type { ReactNode } from 'react'
import { useShownName } from '@/hooks/useShownName'

/** The main heading of a route, which also names the browser tab unless `tabTitle` names it differently. The tab adds the name the header shows once it is known. The root layout focuses it after a route change. A page action sits beside it at the top right and wraps below it on a narrow screen. A page without navigation places it inside its first section. */
export function PageTitle({ title, tabTitle = title, action }: { title: string; tabTitle?: string; action?: ReactNode }) {
  const name = useShownName()
  return (
    <>
      <title>{name ? `${tabTitle} · ${name}` : tabTitle}</title>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 tabIndex={-1} className="min-w-0 break-words">
          {title}
        </h1>
        {action}
      </div>
    </>
  )
}
