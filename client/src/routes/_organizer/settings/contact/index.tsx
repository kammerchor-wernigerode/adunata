import { createFileRoute } from '@tanstack/react-router'
import { destinationSteps } from '@/app/steps'
import { useTranslate } from '@/l10n/translate'
import { SettingsFormPage } from '../-components/SettingsFormPage'
import { settingsLoader } from '../-components/settingsLoader'
import { changeableTables } from '../-components/tables'
import { TextSetting } from '../-components/TextSetting'

export const Route = createFileRoute('/_organizer/settings/contact/')({
  staticData: { steps: [destinationSteps.settings, { to: '/settings/contact', text: 'settings-table-contact' }] },
  loader: settingsLoader,
  component: ContactFormPage,
})

function ContactFormPage() {
  const translate = useTranslate()
  return (
    <SettingsFormPage table={changeableTables.contact}>
      {({ form, fieldOf }) => (
        <TextSetting
          {...fieldOf('contactMail')}
          name="contactMail"
          type="email"
          label={translate('settings-contact-mail')}
          hint={translate('settings-contact-mail-hint')}
          form={form}
        />
      )}
    </SettingsFormPage>
  )
}
