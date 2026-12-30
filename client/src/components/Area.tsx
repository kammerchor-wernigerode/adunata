import type { ComponentProps, ReactNode } from 'react'
import { AlertRegion } from '@/components/AlertRegion'
import { lastStateId } from '@/components/LastState'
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
  alsoReloads?: string[]
  outOfDate?: boolean
  headingComesWithData?: boolean
  followsPageSkeleton?: boolean
  children: ReactNode | ((lastState: ReactNode) => ReactNode)
}

export function Area({ name, source, skeleton, retry, headingId, alsoReloads, outOfDate = false, headingComesWithData = false, followsPageSkeleton, children }: AreaProps) {
  const translate = useTranslate()
  const state = useAreaState(source, followsPageSkeleton)
  useAnnouncedArea(state)

  const old = state === 'loaded' && outOfDate
  const failure = <LoadFailed retry={retry} focusAfterwards={headingId} alsoReloads={alsoReloads} announcedElsewhere />
  const lastState = old && <LoadFailed kind="warning" retry={retry} focusAfterwards={headingId} alsoReloads={[...(alsoReloads ?? []), lastStateId]} announcedElsewhere />
  return (
    <>
      <AlertRegion className="sr-only">
        {state === 'failed' && `${name}: ${translate('error-unexpected')}`}
        {old && `${name}: ${translate('error-last-state')}`}
      </AlertRegion>
      {state === 'skeleton' && <SkeletonFrame>{skeleton}</SkeletonFrame>}
      {state === 'failed' && headingComesWithData && (
        <Section>
          <h2 className="mb-3">{name}</h2>
          {failure}
        </Section>
      )}
      {state === 'failed' && !headingComesWithData && <div className="not-last:mb-4">{failure}</div>}
      {state === 'loaded' && typeof children === 'function' && children(lastState)}
      {state === 'loaded' && typeof children !== 'function' && (
        <>
          {lastState && <div className="not-last:mb-4">{lastState}</div>}
          {children}
        </>
      )}
    </>
  )
}
