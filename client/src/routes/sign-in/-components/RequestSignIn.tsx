import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { requestSignIn } from '@/api/generated/api'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/l10n/translate'
import { SignInSent } from './SignInSent'

/** The request for a sign-in link, which gives way to the sent state. `focusTitle` moves the focus to its heading when it replaces another step of the page. */
export function RequestSignIn({ focusTitle = false }: { focusTitle?: boolean }) {
  const id = useId()
  const translate = useTranslate()
  const [mail, setMail] = useState('')
  const [sent, setSent] = useState(false)
  const [returned, setReturned] = useState(false)
  const section = useRef<HTMLElement>(null)
  const { pending, failed, submit, reset } = useSubmission()

  useEffect(() => {
    if (focusTitle) section.current?.querySelector<HTMLElement>('h1')?.focus()
  }, [focusTitle])

  useEffect(() => {
    if (returned && !sent) document.getElementById(`${id}-mail`)?.focus()
  }, [returned, sent, id])

  function send(event: FormEvent) {
    event.preventDefault()
    const pressedId = document.activeElement?.id === `${id}-mail` ? undefined : `${id}-send`
    return submit(async () => {
      const result: { status: number } = await requestSignIn({ mail })
      if (result.status !== 202) return false
      setSent(true)
      return true
    }, pressedId)
  }

  function enterOtherAddress() {
    setReturned(true)
    setSent(false)
  }

  if (sent) return <SignInSent onOtherAddress={enterOtherAddress} />

  return (
    <Section ref={section}>
      <form onSubmit={send}>
        <PageTitle title={translate('sign-in-title')} />
        <p className="mt-2 mb-4">{translate('sign-in-intro')}</p>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`${id}-mail`}>{translate('sign-in-mail')}</FieldLabel>
            <Input
              id={`${id}-mail`}
              type="email"
              autoComplete="email"
              required
              readOnly={pending}
              value={mail}
              onChange={(event) => {
                setMail(event.target.value)
                reset()
              }}
            />
          </Field>
          <Button id={`${id}-send`} type="submit" size="lg" disabled={pending} className="h-auto min-h-12 w-full py-2 whitespace-normal">
            {translate('sign-in-send')}
          </Button>
          <div role="alert" className="empty:-mt-4">
            {failed && (
              <Alert variant="error">
                <p>{translate('error-unexpected')}</p>
              </Alert>
            )}
          </div>
        </FieldGroup>
      </form>
    </Section>
  )
}
