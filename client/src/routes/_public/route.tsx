import { createFileRoute, Outlet } from '@tanstack/react-router'
import { useLayoutEffect } from 'react'
import { PageFrame } from '@/app/PageFrame'
import { endStartSignBeforeItAppears } from '@/lib/startSign'

export const Route = createFileRoute('/_public')({ component: PublicArea })

function PublicArea() {
  useLayoutEffect(endStartSignBeforeItAppears, [])

  return (
    <PageFrame kind="narrow">
      <Outlet />
    </PageFrame>
  )
}
