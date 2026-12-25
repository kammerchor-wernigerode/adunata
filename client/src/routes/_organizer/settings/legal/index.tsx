import { createFileRoute } from '@tanstack/react-router'
import { useTranslate } from '@/l10n/translate'
import { SettingsFormPage } from '../-components/SettingsFormPage'
import { settingsLoader } from '../-components/settingsLoader'
import { changeableTables } from '../-components/tables'
import { TextSetting } from '../-components/TextSetting'

export const Route = createFileRoute('/_organizer/settings/legal/')({
  loader: settingsLoader,
  staticData: { width: 'reading' },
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
