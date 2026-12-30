import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useSessionEnd } from '@/access/sessionEnd'
import { requestSignIn } from '@/api/generated/api'
import { ActionButton } from '@/components/ActionButton'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { shownLongEnough } from '@/hooks/actionStore'
import { useSubmission } from '@/hooks/useSubmission'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/l10n/translate'
import { holdsCharacterRefusedInMailAddress, trimmed } from '@/lib/invisibleCharacter'
import { parsedUrl } from '@/lib/parsedUrl'
import { formTexts, messageOfAnswer } from '@/lib/refusal'
import { SignInSent } from './SignInSent'

const mailboxName = /^[a-z\d.!#$%&'*+/=?^_`{|}~\u{80}-\u{10FFFF}-]+$/iu
const hostName = /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)*$/i
const internationalName = /^[a-z\d.\u{80}-\u{10FFFF}-]+$/iu
const hyphenAtLabelEdge = /(?:^|\.)-|-(?:\.|$)/

type Problem = 'error-field-required' | 'error-mail-invalid'

function isDomain(domain: string): boolean {
  if (hostName.test(domain)) return true
  return internationalName.test(domain) && !hyphenAtLabelEdge.test(domain) && hostName.test(parsedUrl(`http://${domain}`)?.hostname ?? '')
}

function isCompleteAddress(address: string): boolean {
  const [mailbox = '', domain = '', ...rest] = address.split('@')
  return rest.length === 0 && mailboxName.test(mailbox) && isDomain(domain)
}

function problemOf(address: string): Problem | undefined {
  if (address === '') return 'error-field-required'
  return isCompleteAddress(address) && !holdsCharacterRefusedInMailAddress(address) ? undefined : 'error-mail-invalid'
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
  const { cause, changeLost } = useSessionEnd()
  const expired = cause === 'expired'
  const { action, pending, failure, submit, reset } = useSubmission()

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
      const result: { status: number; data?: unknown } = await requestSignIn({ mail: address })
      if (result.status !== 202) return messageOfAnswer(result, formTexts)
      await shownLongEnough()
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
        {expired && (
          <Alert id={`${id}-expired`} variant="warning" className="mb-4">
            <p>{translate('error-signed-out')}</p>
            <div role="status" className="mt-2 empty:mt-0">
              {changeLost && <p>{translate('sign-in-change-lost')}</p>}
            </div>
          </Alert>
        )}
        <FieldGroup>
          <Field data-invalid={problem ? true : undefined}>
            <FieldLabel htmlFor={`${id}-mail`}>{translate('sign-in-mail')}</FieldLabel>
            <Input
              id={`${id}-mail`}
              data-arrival-focus
              aria-invalid={problem ? true : undefined}
              aria-describedby={`${id}-title ${id}-intro${expired ? ` ${id}-expired` : ''}${problem ? ` ${id}-mail-error` : ''}`}
              type="email"
              name="email"
              autoComplete="email"
              aria-required="true"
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
          <ActionButton id={`${id}-send`} action={action} runningText="running-send" type="submit" size="lg" className="w-full">
            {translate('sign-in-send')}
          </ActionButton>
          <div role="alert" className="empty:-mt-4">
            {failure && (
              <Alert variant="error">
                <p>{translate(failure.id, failure.args)}</p>
              </Alert>
            )}
          </div>
        </FieldGroup>
      </form>
    </Section>
  )
}
