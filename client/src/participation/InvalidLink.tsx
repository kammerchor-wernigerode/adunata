import { ContactSentence } from '@/participation/ContactSentence'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { useTranslate } from '@/l10n/translate'

/** The page of a personal link that does not work. It names no gathering, project or member and does not tell why the link fails. */
export function InvalidLink({ text }: { text: string }) {
  const translate = useTranslate()
  return (
    <Section>
      <PageTitle title={translate('invitation-invalid-title')} />
      <p className="mt-2">{text}</p>
      <ContactSentence />
    </Section>
  )
}
