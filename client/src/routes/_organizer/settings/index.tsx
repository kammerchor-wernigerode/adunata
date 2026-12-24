import { createFileRoute } from '@tanstack/react-router'
import { getReadSettingsQueryOptions, useReadSettings } from '@/api/generated/api'
import { LoadFailed } from '@/components/LoadFailed'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { dataOf, failedToLoad } from '@/lib/dataOf'
import { OperatorSettings } from './-components/OperatorSettings'
import { SettingsForm } from './-components/SettingsForm'

export const Route = createFileRoute('/_organizer/settings/')({
  loader: {
    handler: ({ context: { queryClient } }) => queryClient.prefetchQuery(getReadSettingsQueryOptions({ query: { staleTime: 0 } })),
    staleReloadMode: 'blocking',
  },
  staticData: { width: 'reading' },
  component: SettingsPage,
})

function SettingsPage() {
  const translate = useTranslate()
  const query = useReadSettings({ query: { refetchOnWindowFocus: false, refetchOnReconnect: false } })
  const failed = failedToLoad(query)
  const loaded = failed ? undefined : dataOf(query.data)
  return (
    <>
      <PageTitle title={translate('settings-title')} />
      {failed && <LoadFailed retry={query.refetch} />}
      {loaded && (
        <>
          <SettingsForm settings={loaded.settings} />
          <OperatorSettings {...loaded} />
        </>
      )}
    </>
  )
}
