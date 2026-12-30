import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState } from 'react'
import { forgetPage, rememberedPage } from '@/access/pageAfterSignIn'
import { getCurrentSessionQueryKey, signIn } from '@/api/generated/api'
import { ActionButton } from '@/components/ActionButton'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { shownLongEnough } from '@/hooks/actionStore'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'

/** The confirmation of a sign-in link, which gives way to the expired link. The button has the focus from the start, so Enter signs in, and its description names the heading and the text a screen reader would skip. */
export function ConfirmSignIn({ secret, onRequestNew }: { secret: string; onRequestNew: () => void }) {
  const translate = useTranslate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [invalid, setInvalid] = useState(false)

  const section = useRef<HTMLElement>(null)
  const confirmId = useId()
  const { action, failure, submit } = useSubmission()

  useEffect(() => {
    if (invalid) section.current?.querySelector<HTMLElement>('h1')?.focus()
    else document.getElementById(confirmId)?.focus()
  }, [invalid, confirmId])

  function confirm() {
    return submit(async () => {
      const result: { status: number; data?: unknown } = await signIn({ headers: { Authorization: `Bearer ${secret}` } })
      await shownLongEnough()
      if (result.status === 401) {
        setInvalid(true)
        return true
      }
      if (result.status !== 201) return messageOfAnswer(result)
      window.history.replaceState(null, '', window.location.pathname)
      queryClient.removeQueries({ type: 'inactive' })
      await queryClient.resetQueries({ queryKey: getCurrentSessionQueryKey() })
      const page = rememberedPage(router)
      forgetPage()
      await (page ? router.navigate({ href: page }) : router.navigate({ to: '/gatherings' }))
      return true
    }, confirmId)
  }

  function requestNew() {
    window.history.replaceState(null, '', window.location.pathname)
    onRequestNew()
  }

  if (invalid) {
    return (
      <Section ref={section}>
        <PageTitle title={translate('sign-in-invalid-title')} />
        <p className="mt-2">{translate('sign-in-invalid')}</p>
        <Button className="mt-6 h-auto min-h-11 py-2 text-left whitespace-normal" onClick={requestNew}>
          {translate('sign-in-request-new')}
        </Button>
      </Section>
    )
  }

  return (
    <Section ref={section}>
      <PageTitle id={`${confirmId}-title`} title={translate('sign-in-confirm-title')} />
      <p id={`${confirmId}-text`} className="mt-2">
        {translate('sign-in-confirm-text')}
      </p>
      <ActionButton
        id={confirmId}
        action={action}
        runningText="running-sign-in"
        data-arrival-focus
        aria-describedby={`${confirmId}-title ${confirmId}-text`}
        className="mt-6"
        onClick={confirm}
      >
        {translate('sign-in-confirm')}
      </ActionButton>
      <div role="alert" className="mt-4 empty:mt-0">
        {failure && (
          <Alert variant="error">
            <p>{translate(failure.id, failure.args)}</p>
          </Alert>
        )}
      </div>
    </Section>
  )
}
