import { useEffect, useRef } from 'react'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

/** Shown in place of the request once a link is on its way. It reads the same whether or not the address belongs to an organizer. */
export function SignInSent({ onOtherAddress }: { onOtherAddress: () => void }) {
  const translate = useTranslate()
  const section = useRef<HTMLElement>(null)

  useEffect(() => section.current?.querySelector<HTMLElement>('h1')?.focus(), [])

  return (
    <Section ref={section}>
      <PageTitle title={translate('sign-in-sent-title')} />
      <p className="mt-2">{translate('sign-in-sent')}</p>
      <Button variant="outline" className="mt-6 h-auto min-h-11 py-2 text-left whitespace-normal" onClick={onOtherAddress}>
        {translate('sign-in-other-address')}
      </Button>
    </Section>
  )
}
