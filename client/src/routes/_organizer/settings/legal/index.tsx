import { createFileRoute } from '@tanstack/react-router'
import { destinationSteps } from '@/app/steps'
import { useTranslate } from '@/l10n/translate'
import { SettingsFormPage } from '../-components/SettingsFormPage'
import { settingsLoader } from '../-components/settingsLoader'
import { changeableTables } from '../-components/tables'
import { TextSetting } from '../-components/TextSetting'

export const Route = createFileRoute('/_organizer/settings/legal/')({
  staticData: { steps: [destinationSteps.settings, { to: '/settings/legal', text: 'settings-table-legal' }] },
  loader: settingsLoader,
  component: LegalFormPage,
})

function LegalFormPage() {
  const translate = useTranslate()
  return (
    <SettingsFormPage table={changeableTables.legal}>
      {({ form, fieldOf }) => (
        <>
          <TextSetting {...fieldOf('privacyUrl')} name="privacyUrl" type="url" label={translate('settings-privacy-url')} form={form} />
          <TextSetting {...fieldOf('imprintUrl')} name="imprintUrl" type="url" label={translate('settings-imprint-url')} form={form} />
        </>
      )}
    </SettingsFormPage>
  )
}
