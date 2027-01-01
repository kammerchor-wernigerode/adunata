import { type ReactNode, useLayoutEffect } from 'react'
import { useShownName } from '@/hooks/useShownName'
import { endStartSign } from '@/lib/startSign'

/** The main heading of a route, which also names the browser tab unless `tabTitle` names it differently. The tab adds the name the header shows once it is known. The root layout focuses it after a route change. A muted line may follow directly below it. A page action sits beside them at the top right and wraps below it on a narrow screen. A page in the narrow frame places it inside its first section. */
export function PageTitle({ id, title, tabTitle = title, subtitle, action }: { id?: string; title: string; tabTitle?: string; subtitle?: string; action?: ReactNode }) {
  const name = useShownName()
  useLayoutEffect(endStartSign, [])
  return (
    <>
      <title>{name ? `${tabTitle} · ${name.text}` : tabTitle}</title>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 id={id} tabIndex={-1} className="break-words">
            {title}
          </h1>
          {subtitle && <p data-part="subtitle" className="text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
    </>
  )
}
