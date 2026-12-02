import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useOrganizer } from '@/hooks/useOrganizer'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { hasFailed } from '@/lib/dataOf'

/** Shown in place of a page whose data could not load, for example while the server is unreachable. Its heading stands inside the section, or above it on a page with the navigation of an organizer. */
export function RouteError() {
  const translate = useTranslate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const organizer = useOrganizer()
  const { pending, submit } = useSubmission()

  function retry() {
    return submit(async () => {
      await queryClient.resetQueries({ predicate: (query) => hasFailed(query.state) })
      await router.invalidate()
      return true
    })
  }

  const title = <PageTitle title={translate('error-page-title')} />
  return (
    <>
      {organizer && title}
      <Section>
        {!organizer && title}
        <p role="alert" className="mt-2 first:mt-0">
          {translate('error-page-text')}
        </p>
        <Button className="mt-6 h-auto min-h-11 py-2 text-left whitespace-normal" disabled={pending} onClick={retry}>
          {translate('error-retry')}
        </Button>
      </Section>
    </>
  )
}
