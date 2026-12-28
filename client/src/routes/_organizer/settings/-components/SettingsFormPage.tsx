import { useId, type ComponentProps } from 'react'
import { LoadFailed } from '@/components/LoadFailed'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { SettingsForm } from './SettingsForm'
import { useSettings } from './useSettings'

export function SettingsFormPage({ table, children }: Pick<ComponentProps<typeof SettingsForm>, 'table' | 'children'>) {
  const titleId = useId()
  const translate = useTranslate()
  const { failed, loaded, refetch } = useSettings()
  return (
    <>
      <PageTitle id={titleId} title={translate('settings-edit-table', { table: translate(table.title) })} />
      <NarrowColumn>
        {failed && <LoadFailed retry={refetch} focusAfterwards={titleId} />}
        {loaded && (
          <SettingsForm table={table} settings={loaded.settings}>
            {children}
          </SettingsForm>
        )}
      </NarrowColumn>
    </>
  )
}
