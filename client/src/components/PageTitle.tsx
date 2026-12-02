import type { ReactNode } from 'react'
import { useTranslate } from '@/l10n/translate'

/** The main heading of a route, which also names the browser tab unless `tabTitle` names it differently. The root layout focuses it after a route change. A page action sits beside it at the top right and wraps below it on a narrow screen. A page without navigation places it inside its first section. */
export function PageTitle({ title, tabTitle = title, action }: { title: string; tabTitle?: string; action?: ReactNode }) {
  const translate = useTranslate()
  return (
    <>
      <title>{`${tabTitle} · ${translate('product-name')}`}</title>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 tabIndex={-1} className="min-w-0 break-words">
          {title}
        </h1>
        {action}
      </div>
    </>
  )
}
