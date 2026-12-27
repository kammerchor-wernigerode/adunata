import { createFileRoute, Outlet } from '@tanstack/react-router'
import { PageFrame } from '@/app/PageFrame'

export const Route = createFileRoute('/_public')({ component: PublicArea })

function PublicArea() {
  return (
    <PageFrame kind="narrow">
      <Outlet />
    </PageFrame>
  )
}
