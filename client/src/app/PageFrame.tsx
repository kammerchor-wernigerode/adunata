import { type ReactNode, useLayoutEffect, useMemo, useState } from 'react'
import { FrameContext, type FrameKind } from '@/app/frame'
import { OrganizerFrame } from '@/app/OrganizerFrame'
import { PageBody } from '@/app/PageBody'
import { PageHeader } from '@/app/PageHeader'
import { endStartSign } from '@/lib/startSign'

export function PageFrame({ kind, children }: { kind: FrameKind; children: ReactNode }) {
  const [failed, setFailed] = useState(false)
  const frame = useMemo(() => ({ kind, failed, setFailed }), [kind, failed])
  useLayoutEffect(endStartSign, [])
  return (
    <FrameContext value={frame}>
      {kind === 'organizer' ? (
        <OrganizerFrame>
          {(wide) => (
            <PageBody kind={kind} besideSidebar={wide}>
              {children}
            </PageBody>
          )}
        </OrganizerFrame>
      ) : (
        <div className="flex min-h-screen flex-col">
          <PageHeader />
          <PageBody kind={kind}>{children}</PageBody>
        </div>
      )}
    </FrameContext>
  )
}
