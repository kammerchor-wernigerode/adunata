import { createFileRoute } from '@tanstack/react-router'
import { ContactSentence } from '@/participation/ContactSentence'
import { Frame } from '@/components/Frame'
import { InvalidLink } from '@/participation/InvalidLink'
import { PageTitle } from '@/components/PageTitle'
import { ProjectDescription } from '@/planning/ProjectDescription'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { useFragmentSecret } from '@/hooks/useFragmentSecret'
import { useProjectPage } from '@/participation/useProjectPage'
import { formatSpan } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { loadedData } from '@/lib/source'
import { dayOf } from '@/lib/dayOrTime'
import { PastGatherings } from './-components/PastGatherings'
import { ProjectCard } from './-components/ProjectCard'

export const Route = createFileRoute('/_public/project/')({ component: ProjectLinkPage })

/** The page a member reaches through the link to a project. Each gathering that has not ended is a card that saves on its own. Past gatherings sit folded below. A reload that fails after the first load keeps the cards with their drafts and says so in the live region. */
function ProjectLinkPage() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const [secret] = useFragmentSecret()
  const page = useProjectPage(secret)

  if (secret === '' || page.data?.status === 404) return <InvalidLink text={translate('project-link-invalid')} />
  const data = loadedData(page)
  if (!data) return null
  const refetchFailed = page.isError
  const { name, description, firstName, inLineUp, gatherings, movedGathering, instanceTimeZone } = data
  const current = gatherings.filter((gathering) => gathering.state !== 'ended')
  const past = gatherings.filter((gathering) => gathering.state === 'ended')
  const answerable = current.filter((gathering) => gathering.state !== 'cancelled')
  const first = gatherings[0]
  const last = gatherings.reduce((latest, gathering) => (dayOf(gathering.end) > latest ? dayOf(gathering.end) : latest), '')
  const subtitle = first ? `${formatSpan(dayOf(first.start), last, locale)}, ${translate('gatherings-count', { count: gatherings.length })}` : undefined

  return (
    <>
      <Section>
        <PageTitle title={name} subtitle={subtitle} />
        <div role="status">
          {movedGathering && (
            <Frame className="mt-3">
              <p>{translate('project-moved-gathering', { title: movedGathering, name })}</p>
            </Frame>
          )}
        </div>
        <div role="alert" className="mt-3 empty:mt-0">
          {refetchFailed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
        </div>
        <p className="mt-3">{translate(inLineUp ? 'project-link-line-up' : 'project-link-asked', { firstName })}</p>
        {inLineUp && <ContactSentence />}
        {description && (
          <div className="mt-4">
            <ProjectDescription key={description} description={description} />
          </div>
        )}
        {answerable.length > 1 && (
          <p role="status" className="mt-4 text-muted-foreground">
            {translate('project-link-answered', { answered: answerable.filter((gathering) => gathering.response).length, total: answerable.length })}
          </p>
        )}
      </Section>
      {gatherings.length === 0 && <p className="text-muted-foreground">{translate('gatherings-no-upcoming')}</p>}
      {current.map((gathering) => (
        <ProjectCard key={`${secret}:${gathering.id}`} gathering={gathering} inLineUp={inLineUp} instanceTimeZone={instanceTimeZone} secret={secret} />
      ))}
      {past.length > 0 && <PastGatherings gatherings={past} instanceTimeZone={instanceTimeZone} />}
    </>
  )
}
