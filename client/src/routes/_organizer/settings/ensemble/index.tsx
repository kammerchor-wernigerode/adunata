import { createFileRoute } from '@tanstack/react-router'
import { destinationSteps } from '@/app/steps'
import { useTranslate } from '@/l10n/translate'
import { SettingsFormPage } from '../-components/SettingsFormPage'
import { settingsLoader } from '../-components/settingsLoader'
import { changeableTables } from '../-components/tables'
import { TextSetting } from '../-components/TextSetting'

export const Route = createFileRoute('/_organizer/settings/ensemble/')({
  staticData: { steps: [destinationSteps.settings, { to: '/settings/ensemble', text: 'settings-table-ensemble' }] },
  loader: settingsLoader,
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
