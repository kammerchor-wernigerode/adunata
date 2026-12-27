import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { requestSignIn } from '@/api/generated/api'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/l10n/translate'
import { holdsInvisibleCharacter, trimmed } from '@/lib/invisibleCharacter'
import { SignInSent } from './SignInSent'

const mailboxName = String.raw`[\p{Alphabetic}\p{N}.!#$%&'*+/=?^_\x60{|}~-]+`
const labelEdge = String.raw`[a-z\d\u{80}-\u{10FFFF}]`
const domainLabel = `${labelEdge}(?:(?:${labelEdge}|-){0,61}${labelEdge})?`
const completeAddress = new RegExp(String.raw`^${mailboxName}@${domainLabel}(?:\.${domainLabel})*$`, 'iu')

type Problem = 'error-field-required' | 'error-mail-invalid'

function problemOf(address: string): Problem | undefined {
  if (address === '') return 'error-field-required'
  return completeAddress.test(address) && !holdsInvisibleCharacter(address) ? undefined : 'error-mail-invalid'
}

/** The request for a sign-in link, which gives way to the sent state. The mail field has the focus from the start, so Enter sends an address that the browser filled in, and its description names the heading and the text a screen reader would skip. `focusTitle` moves the focus to the heading instead when the request replaces another step of the page. */
export function RequestSignIn({ focusTitle = false }: { focusTitle?: boolean }) {
  const id = useId()
  const translate = useTranslate()
  const [mail, setMail] = useState('')
  const [problem, setProblem] = useState<Problem>()
  const [sent, setSent] = useState(false)
  const [returned, setReturned] = useState(false)
  const section = useRef<HTMLElement>(null)
  const { pending, failed, submit, reset } = useSubmission()

  useEffect(() => {
    if (sent) return
    if (focusTitle && !returned) section.current?.querySelector<HTMLElement>('h1')?.focus()
    else document.getElementById(`${id}-mail`)?.focus()
  }, [focusTitle, returned, sent, id])

  function send(event: FormEvent) {
    event.preventDefault()
    const address = trimmed(mail)
    const found = problemOf(address)
    setProblem(found)
    if (found) return document.getElementById(`${id}-mail`)?.focus()
    return submit(async () => {
      const result: { status: number } = await requestSignIn({ mail: address })
      if (result.status !== 202) return false
      setSent(true)
      return true
    }, `${id}-send`)
  }

  function enterOtherAddress() {
    setReturned(true)
    setSent(false)
  }

  if (sent) return <SignInSent onOtherAddress={enterOtherAddress} />

  return (
    <Section ref={section}>
      <form noValidate onSubmit={send}>
        <PageTitle id={`${id}-title`} title={translate('sign-in-title')} />
        <p id={`${id}-intro`} className="mt-2 mb-4">
          {translate('sign-in-intro')}
        </p>
        <FieldGroup>
          <Field data-invalid={problem ? true : undefined}>
            <FieldLabel htmlFor={`${id}-mail`}>{translate('sign-in-mail')}</FieldLabel>
            <Input
              id={`${id}-mail`}
              data-arrival-focus
              aria-invalid={problem ? true : undefined}
              aria-describedby={`${id}-title ${id}-intro${problem ? ` ${id}-mail-error` : ''}`}
              type="email"
              name="email"
              autoComplete="email"
              required
              readOnly={pending}
              value={mail}
              onChange={(event) => {
                setMail(event.target.value)
                setProblem(undefined)
                reset()
              }}
            />
            <FieldError id={`${id}-mail-error`} errors={problem ? [{ message: translate(problem) }] : []} />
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
