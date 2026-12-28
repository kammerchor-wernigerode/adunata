import { createFileRoute } from '@tanstack/react-router'
import { destinationSteps } from '@/app/steps'
import { useTranslate } from '@/l10n/translate'
import { Lock } from '../-components/Lock'
import { SettingsFormPage } from '../-components/SettingsFormPage'
import { settingsLoader } from '../-components/settingsLoader'
import { settingKeys, settingOf } from '../-components/settingValues'
import { changeableTables } from '../-components/tables'
import { LanguageSetting } from './-components/LanguageSetting'

export const Route = createFileRoute('/_organizer/settings/localization/')({
  staticData: { steps: [destinationSteps.settings, { to: '/settings/localization', text: 'settings-table-localization' }] },
  loader: settingsLoader,
  component: LocalizationFormPage,
})

function LocalizationFormPage() {
  const translate = useTranslate()
  return (
    <SettingsFormPage table={changeableTables.localization}>
      {({ form, fieldOf, settings }) => (
        <>
          <LanguageSetting {...fieldOf('defaultLanguage')} defaultLanguage={settingOf(settings, settingKeys.defaultLanguage)?.default ?? ''} form={form} />
          <dl className="flex flex-col gap-2">
            <dt className="flex min-h-6 items-center font-semibold">
              <span className="min-w-0 wrap-anywhere hyphens-auto">{translate('settings-time-zone')}</span>
              <Lock name={translate('settings-time-zone')} explanation={translate('settings-locked')} />
            </dt>
            <dd className="wrap-anywhere">{settingOf(settings, 'localization.time-zone')?.value}</dd>
          </dl>
        </>
      )}
    </SettingsFormPage>
  )
}
