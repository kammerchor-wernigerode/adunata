import { useId, type ComponentProps } from 'react'
import { LastState } from '@/components/LastState'
import { LoadFailed } from '@/components/LoadFailed'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { SettingsForm } from './SettingsForm'
import { useSettings } from './useSettings'

export function SettingsFormPage({ table, children }: Pick<ComponentProps<typeof SettingsForm>, 'table' | 'children'>) {
  const titleId = useId()
  const translate = useTranslate()
  const { query, failed, loaded } = useSettings()
  return (
    <>
      <LastState queries={[query]} />
      <PageTitle id={titleId} title={translate('settings-edit-table', { table: translate(table.title) })} />
      <NarrowColumn>
        {failed && <LoadFailed retry={query.refetch} focusAfterwards={titleId} />}
        {loaded && (
          <SettingsForm table={table} settings={loaded.settings}>
            {children}
          </SettingsForm>
        )}
      </NarrowColumn>
    </>
  )
}
