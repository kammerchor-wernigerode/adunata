import { type ComponentProps, type ReactNode, useEffect, useState } from 'react'
import { LoadFailed } from '@/components/LoadFailed'
import { Section } from '@/components/Section'
import { SkeletonFrame } from '@/components/SkeletonFrame'
import { useAnnouncedArea } from '@/hooks/loadingAnnouncement'
import { useAreaState } from '@/hooks/useAreaState'
import { useTranslate } from '@/l10n/translate'
import type { Source } from '@/lib/source'

type AreaProps = {
  name: string
  source: Source<unknown>['state']
  skeleton: ReactNode
  retry: ComponentProps<typeof LoadFailed>['retry']
  headingId: string
  headingComesWithData?: boolean
  followsPageSkeleton?: boolean
  children: ReactNode
}

export function Area({ name, source, skeleton, retry, headingId, headingComesWithData = false, followsPageSkeleton, children }: AreaProps) {
  const translate = useTranslate()
  const state = useAreaState(source, followsPageSkeleton)
  const [regionStands, setRegionStands] = useState(false)
  useAnnouncedArea(state)

  useEffect(() => {
    const later = setTimeout(() => setRegionStands(true))
    return () => clearTimeout(later)
  }, [])

  const failure = <LoadFailed retry={retry} focusAfterwards={headingId} announcedElsewhere />
  return (
    <>
      <div role="alert" className="sr-only">
        {regionStands && state === 'failed' && `${name}: ${translate('error-unexpected')}`}
      </div>
      {state === 'skeleton' && <SkeletonFrame>{skeleton}</SkeletonFrame>}
      {state === 'failed' && headingComesWithData && (
        <Section>
          <h2 className="mb-3">{name}</h2>
          {failure}
        </Section>
      )}
      {state === 'failed' && !headingComesWithData && <div className="not-last:mb-4">{failure}</div>}
      {state === 'loaded' && children}
    </>
  )
}
