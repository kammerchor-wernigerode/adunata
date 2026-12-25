import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'
import type { ChangeableTable } from './tables'

export function SettingPanel({ title, editAt, children }: { title: string; editAt?: ChangeableTable['to']; children: ReactNode }) {
  const translate = useTranslate()
  return (
    <Section
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3 @columns/page:grid-cols-[12rem_minmax(0,1fr)_7.5rem]',
        editAt && '@columns/page:py-3',
      )}
    >
      <h3 className={cn('leading-normal wrap-anywhere hyphens-auto', editAt && 'self-center @columns/page:self-start @columns/page:py-2.5')}>{title}</h3>
      {editAt && (
        <Button asChild variant="outline" className="@columns/page:col-start-3 @columns/page:row-start-1 @columns/page:justify-self-end">
          <Link to={editAt} aria-label={translate('settings-edit-table', { table: title })}>
            {translate('settings-edit')}
          </Link>
        </Button>
      )}
      <dl
        className={cn(
          'col-[1/-1] row-start-2 grid min-w-0 gap-3 @columns/page:row-start-1',
          editAt ? '@columns/page:col-[2] @columns/page:py-2.5' : '@columns/page:col-[2/-1]',
        )}
      >
        {children}
      </dl>
    </Section>
  )
}
