import { createFileRoute } from '@tanstack/react-router'
import { ContactSentence } from '@/participation/ContactSentence'
import { Frame } from '@/components/Frame'
import { InvalidLink } from '@/participation/InvalidLink'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { ProjectDescription } from '@/planning/ProjectDescription'
import { Section } from '@/components/Section'
import { useLegalLinks } from '@/api/generated/api'
import { useClearedLoadingAnnouncement } from '@/hooks/loadingAnnouncement'
import { oncePerLink } from '@/participation/oncePerLink'
import { useLinkWait } from '@/participation/useLinkWait'
import { useProjectPage } from '@/participation/useProjectPage'
import { formatSpan } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { loadedData } from '@/lib/source'
import { dayOf } from '@/lib/dayOrTime'
import { PastGatherings } from './-components/PastGatherings'
import { ProjectCard } from './-components/ProjectCard'
import { ProjectSkeleton } from './-components/ProjectSkeleton'

export const Route = createFileRoute('/_public/project/')({ component: oncePerLink(ProjectLinkPage) })

/** The page a member reaches through the link to a project. Each gathering that has not ended is a card that saves on its own. Past gatherings sit folded below. */
function ProjectLinkPage({ secret }: { secret: string }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const page = useProjectPage(secret)
  const legalLinks = useLegalLinks()
  const wait = useLinkWait({ loading: secret !== '' && page.isPending, completing: page.data?.status === 200 && legalLinks.isPending })
  useClearedLoadingAnnouncement()

  if (!wait.over) return wait.skeleton ? <ProjectSkeleton /> : null
  if (secret === '' || page.data?.status === 404) return <InvalidLink text={translate('project-link-invalid')} />
  const data = loadedData(page)
  if (!data) return null
  const { name, description, firstName, inLineUp, gatherings, movedGathering, instanceTimeZone } = data
  const current = gatherings.filter((gathering) => gathering.state !== 'ended')
  const past = gatherings.filter((gathering) => gathering.state === 'ended')
  const answerable = current.filter((gathering) => gathering.state !== 'cancelled')
  const first = gatherings[0]
  const last = gatherings.reduce((latest, gathering) => (dayOf(gathering.end) > latest ? dayOf(gathering.end) : latest), '')
  const subtitle = first ? `${formatSpan(dayOf(first.start), last, locale)}, ${translate('gatherings-count', { count: gatherings.length })}` : undefined

  return (
    <>
      <LastState queries={[page]} />
      <Section>
        <div data-part="title">
          <PageTitle title={name} subtitle={subtitle} />
        </div>
        <div role="status">
          {movedGathering && (
            <Frame className="mt-3">
              <p>{translate('project-moved-gathering', { title: movedGathering, name })}</p>
            </Frame>
          )}
        </div>
        <p data-part="greeting" className="mt-3">{translate(inLineUp ? 'project-link-line-up' : 'project-link-asked', { firstName })}</p>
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
        <ProjectCard key={gathering.id} gathering={gathering} inLineUp={inLineUp} instanceTimeZone={instanceTimeZone} secret={secret} outOfDate={page.isError} />
      ))}
      {past.length > 0 && <PastGatherings gatherings={past} instanceTimeZone={instanceTimeZone} />}
    </>
  )
}
