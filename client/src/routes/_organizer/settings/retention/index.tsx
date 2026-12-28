import { createFileRoute } from '@tanstack/react-router'
import { useId } from 'react'
import { destinationSteps } from '@/app/steps'
import { useTranslate } from '@/l10n/translate'
import { SettingsFormPage } from '../-components/SettingsFormPage'
import { settingsLoader } from '../-components/settingsLoader'
import { settingKeys, settingOf } from '../-components/settingValues'
import { changeableTables } from '../-components/tables'
import { PeriodField } from './-components/PeriodField'

export const Route = createFileRoute('/_organizer/settings/retention/')({
  staticData: { steps: [destinationSteps.settings, { to: '/settings/retention', text: 'settings-table-retention' }] },
  loader: settingsLoader,
  component: RetentionFormPage,
})

function RetentionFormPage() {
  const startId = useId()
  const translate = useTranslate()
  return (
    <SettingsFormPage table={changeableTables.retention}>
      {({ form, fieldOf, settings }) => (
        <>
          <p id={startId} className="text-muted-foreground">
            {translate('settings-period-start')}
          </p>
          <PeriodField
            {...fieldOf('commentDays')}
            name="commentDays"
            label={translate('settings-comment-days')}
            neverLabel={translate('settings-comments-never')}
            neverHint={translate('settings-comments-never-hint')}
            defaultDays={Number(settingOf(settings, settingKeys.commentDays)?.default)}
            describedBy={startId}
            form={form}
          />
          <PeriodField
            {...fieldOf('responseDays')}
            name="responseDays"
            label={translate('settings-response-days')}
            neverLabel={translate('settings-responses-never')}
            defaultDays={Number(settingOf(settings, settingKeys.responseDays)?.default)}
            describedBy={startId}
            form={form}
          />
        </>
      )}
    </SettingsFormPage>
  )
}
