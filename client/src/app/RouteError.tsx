import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useId } from 'react'
import { useFrame } from '@/app/frame'
import { PageFrame } from '@/app/PageFrame'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useRetry } from '@/hooks/useRetry'
import { useTranslate } from '@/l10n/translate'
import { hasFailed } from '@/lib/dataOf'

export function RouteError() {
  const translate = useTranslate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const frame = useFrame()
  const id = useId()
  const { pending, retry } = useRetry(id)

  async function reload() {
    await queryClient.resetQueries({ predicate: (query) => hasFailed(query.state) })
    await router.invalidate()
    return !router.state.matches.some((match) => match.status === 'error')
  }

  const title = <PageTitle title={translate('error-page-title')} />
  const inOrganizerFrame = frame === 'organizer'
  const section = (
    <Section>
      {!inOrganizerFrame && title}
      <p role="alert" className="mt-2 first:mt-0">
        {translate('error-page-text')}
      </p>
      <Button id={id} className="mt-6 h-auto min-h-11 py-2 text-left whitespace-normal" disabled={pending} onClick={() => retry(reload)}>
        {translate('error-retry')}
      </Button>
    </Section>
  )
  if (!frame) return <PageFrame kind="narrow">{section}</PageFrame>
  if (!inOrganizerFrame) return section
  return (
    <>
      {title}
      <NarrowColumn>{section}</NarrowColumn>
    </>
  )
}
