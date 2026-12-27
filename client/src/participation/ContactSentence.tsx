import { useLegalLinks } from '@/api/generated/api'
import { useTranslate } from '@/l10n/translate'

/** "You can also write to {address}." with the contact mail address of the operator as a `mailto:` link. Without such an address it renders nothing. */
export function ContactSentence() {
  const translate = useTranslate()
  const address = useLegalLinks().data?.data.contactMail
  if (!address) return null
  const marker = '\u0000'
  const [before, after] = translate('invitation-invalid-contact', { address: marker }).split(marker)
  return (
    <p className="mt-2">
      {before}
      <a href={`mailto:${address}`}>{address}</a>
      {after}
    </p>
  )
}
