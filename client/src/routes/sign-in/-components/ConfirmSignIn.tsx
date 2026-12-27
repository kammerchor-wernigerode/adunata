import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState } from 'react'
import { getCurrentSessionQueryKey, signIn } from '@/api/generated/api'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'

/** The confirmation of a sign-in link, which gives way to the expired link. The button has the focus from the start, so Enter signs in, and its description names the heading and the text a screen reader would skip. */
export function ConfirmSignIn({ secret, onRequestNew }: { secret: string; onRequestNew: () => void }) {
  const translate = useTranslate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [invalid, setInvalid] = useState(false)

  const section = useRef<HTMLElement>(null)
  const confirmId = useId()
  const { pending, failed, submit } = useSubmission()

  useEffect(() => {
    if (invalid) section.current?.querySelector<HTMLElement>('h1')?.focus()
    else document.getElementById(confirmId)?.focus()
  }, [invalid, confirmId])

  function confirm() {
    return submit(async () => {
      const result: { status: number } = await signIn({ headers: { Authorization: `Bearer ${secret}` } })
      if (result.status === 401) {
        setInvalid(true)
        return true
      }
      if (result.status !== 201) return false
      window.history.replaceState(null, '', window.location.pathname)
      queryClient.removeQueries({ type: 'inactive' })
      await queryClient.resetQueries({ queryKey: getCurrentSessionQueryKey() })
      await navigate({ to: '/gatherings' })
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
      <Button
        id={confirmId}
        data-arrival-focus
        aria-describedby={`${confirmId}-title ${confirmId}-text`}
        className="mt-6 h-auto min-h-11 py-2 text-left whitespace-normal"
        disabled={pending}
        onClick={confirm}
      >
        {translate('sign-in-confirm')}
      </Button>
      <div role="alert" className="mt-4 empty:mt-0">
        {failed && (
          <Alert variant="error">
            <p>{translate('error-unexpected')}</p>
          </Alert>
        )}
      </div>
    </Section>
  )
}
