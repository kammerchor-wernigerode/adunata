import type { ReactNode } from 'react'
import { FrameContext, type FrameKind } from '@/app/frame'
import { OrganizerFrame } from '@/app/OrganizerFrame'
import { PageBody } from '@/app/PageBody'
import { PageHeader } from '@/app/PageHeader'

export function PageFrame({ kind, children }: { kind: FrameKind; children: ReactNode }) {
  return (
    <FrameContext value={kind}>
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
