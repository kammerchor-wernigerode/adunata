import type { ReactNode } from 'react'
import { useTranslate } from '@/l10n/translate'
import { Lock } from './Lock'

export function SettingRow({ label, locked = false, children }: { label: string; locked?: boolean; children: ReactNode }) {
  const translate = useTranslate()
  return (
    <div data-slot="setting-row" className="@columns/page:grid @columns/page:grid-cols-[16.5rem_minmax(0,1fr)] @columns/page:items-start @columns/page:gap-x-4">
      <dt className="flex items-center text-muted-foreground">
        <span className="min-w-0 wrap-anywhere hyphens-auto">{label}</span>
        {locked && <Lock inRow name={label} explanation={translate('settings-locked')} />}
      </dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  )
}
