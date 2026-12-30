import { createFileRoute, Link } from '@tanstack/react-router'
import { useId, useState } from 'react'
import { getListSectionsQueryOptions, useListSections } from '@/api/generated/api'
import { Area } from '@/components/Area'
import { LastState } from '@/components/LastState'
import { LoadFailed } from '@/components/LoadFailed'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useTranslate } from '@/l10n/translate'
import { isAreaOutOfDate, loadedData, queriesAbovePage } from '@/lib/source'
import { Lock } from './-components/Lock'
import { PasswordValue } from './-components/PasswordValue'
import { SettingPanel } from './-components/SettingPanel'
import { SettingRow } from './-components/SettingRow'
import { settingsLoader } from './-components/settingsLoader'
import { SettingValue } from './-components/SettingValue'
import { settingOf } from './-components/settingValues'
import { changeableTables, isLocked, isTableLocked, serverTables } from './-components/tables'
import { useSettings } from './-components/useSettings'

export const Route = createFileRoute('/_organizer/settings/')({
  loader: (options) => Promise.all([settingsLoader(options), options.context.queryClient.prefetchQuery(getListSectionsQueryOptions())]),
  component: SettingsPage,
})

function SettingsPage() {
  const failedToLoad = useFailedToLoad()
  const id = useId()
  const translate = useTranslate()
  const { query, failed, loaded } = useSettings()
  const sectionsQuery = useListSections()
  const [retriedAbove, setRetriedAbove] = useState(false)
  const sectionsFailed = failedToLoad(sectionsQuery)
  const sections = sectionsFailed ? undefined : loadedData(sectionsQuery)
  const titleId = `${id}-title`
  const listsId = `${id}-lists`
  const rulesId = `${id}-rules`
  const serverId = `${id}-server`

  if (failed && sectionsFailed) {
    return (
      <>
        <PageTitle id={titleId} title={translate('settings-title')} />
        <LoadFailed retry={() => Promise.all([query.refetch(), sectionsQuery.refetch()])} focusAfterwards={titleId} alsoReloads={[listsId, rulesId]} />
      </>
    )
  }

  const above = queriesAbovePage([], [[sectionsQuery], [query]], retriedAbove)
  const warnedAbove = above.length > 0

  return (
    <>
      <LastState queries={above} areas={[listsId, rulesId]} onRetryChange={setRetriedAbove} />
      <PageTitle id={titleId} title={translate('settings-title')} />
      <section aria-labelledby={listsId} className="mt-2 flex flex-col gap-3">
        <h2 id={listsId} tabIndex={-1} className="wrap-anywhere hyphens-auto">
          {translate('settings-lists')}
        </h2>
        <Area
          name={translate('settings-lists')}
          source={sectionsFailed ? 'failed' : 'loaded'}
          skeleton={null}
          retry={sectionsQuery.refetch}
          headingId={listsId}
          outOfDate={!warnedAbove && isAreaOutOfDate([sectionsQuery])}
        >
          {(lastState) => lastState}
        </Area>
        {sections && (
          <Section padded={false}>
            <ul>
              <li className="flex min-h-12 flex-wrap items-center gap-x-4 px-4 py-2 @columns/page:grid @columns/page:grid-cols-[12rem_minmax(0,1fr)] @columns/page:px-5">
                <Link to="/settings/sections" className="min-w-0 wrap-anywhere">
                  {translate('sections-title')}
                </Link>
                <span className="text-sm text-muted-foreground">{sections.length === 0 ? translate('sections-empty-title') : translate('staffing-sections', { count: sections.length })}</span>
              </li>
            </ul>
          </Section>
        )}
      </section>
      <section aria-labelledby={rulesId} className="mt-4 flex flex-col gap-4">
        <h2 id={rulesId} tabIndex={-1} className="-mb-1 wrap-anywhere hyphens-auto">
          {translate('settings-rules')}
        </h2>
        <Area
          name={translate('settings-rules')}
          source={failed ? 'failed' : 'loaded'}
          skeleton={null}
          retry={query.refetch}
          headingId={rulesId}
          alsoReloads={[titleId]}
          outOfDate={!warnedAbove && isAreaOutOfDate([query])}
        >
          {(lastState) => lastState}
        </Area>
        {loaded &&
          Object.values(changeableTables).map((table) => (
            <SettingPanel key={table.to} title={translate(table.title)} editAt={isTableLocked(loaded.settings, table) ? undefined : table.to}>
              {Object.entries(table.rows).map(([key, label]) => (
                <SettingRow key={key} label={translate(label)} locked={isLocked(loaded.settings, key)}>
                  <SettingValue setting={settingOf(loaded.settings, key)} />
                </SettingRow>
              ))}
            </SettingPanel>
          ))}
      </section>
      {loaded && (
        <section aria-labelledby={serverId} className="mt-4 flex flex-col gap-4">
          <div className="-mb-1 flex items-center">
            <h2 id={serverId} className="min-w-0 wrap-anywhere hyphens-auto">
              {translate('settings-server')}
            </h2>
            <Lock name={translate('settings-server')} explanation={translate('settings-server-locked')} />
          </div>
          {Object.entries(serverTables).map(([name, table]) => (
            <SettingPanel key={name} title={translate(table.title)}>
              {Object.entries(table.rows).map(([key, label]) => (
                <SettingRow key={key} label={translate(label)}>
                  <SettingValue setting={settingOf(loaded.settings, key)} />
                </SettingRow>
              ))}
              {name === 'smtp' && (
                <SettingRow label={translate('settings-smtp-password')}>
                  <PasswordValue isSet={loaded.mailPasswordSet} />
                </SettingRow>
              )}
            </SettingPanel>
          ))}
        </section>
      )}
    </>
  )
}
