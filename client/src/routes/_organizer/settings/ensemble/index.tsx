import { createFileRoute } from '@tanstack/react-router'
import { useTranslate } from '@/l10n/translate'
import { SettingsFormPage } from '../-components/SettingsFormPage'
import { settingsLoader } from '../-components/settingsLoader'
import { changeableTables } from '../-components/tables'
import { TextSetting } from '../-components/TextSetting'

export const Route = createFileRoute('/_organizer/settings/ensemble/')({
  loader: settingsLoader,
  staticData: { width: 'reading' },
  component: EnsembleFormPage,
})

function EnsembleFormPage() {
  const translate = useTranslate()
  return (
    <SettingsFormPage table={changeableTables.ensemble}>
      {({ form, fieldOf }) => (
        <TextSetting {...fieldOf('ensembleName')} name="ensembleName" label={translate('settings-ensemble-name')} form={form} />
      )}
    </SettingsFormPage>
  )
}
