import type { UseQueryOptions } from '@tanstack/react-query'
import { getGetGatheringQueryOptions, getGetProjectQueryOptions } from '@/api/generated/api'
import { destinations } from '@/app/destinations'
import type { FileRouteTypes } from '@/routeTree.gen'

type StepParams = Record<string, string>

type NameQuery = Pick<UseQueryOptions<unknown, void, string | undefined>, 'queryFn' | 'select'> & { queryKey: readonly unknown[]; enabled: false }

export type Step = { to: FileRouteTypes['to'] } & ({ text: string; name?: undefined } | { text?: string; name: (params: StepParams) => NameQuery })

declare module '@tanstack/react-router' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation needs an interface
  interface StaticDataRouteOption {
    steps?: Step[]
  }
}

export function nameFrom<R extends { status: number; data: unknown }>(
  { queryKey, queryFn }: UseQueryOptions<R, void> & { queryKey: readonly unknown[] },
  read: (data: Extract<R, { status: 200 }>['data']) => string | undefined,
): NameQuery {
  return {
    queryKey,
    queryFn,
    enabled: false,
    select: (answer) => {
      const { status, data } = answer as R
      return status === 200 ? read(data) : undefined
    },
  }
}

const [gatherings, members, settings] = destinations

export const destinationSteps = { gatherings, members, settings }

export const gatheringStep: Step = {
  to: '/gatherings/$gatheringId',
  name: ({ gatheringId }) => nameFrom(getGetGatheringQueryOptions(Number(gatheringId)), ({ title }) => title),
}

export const projectStep: Step = {
  to: '/projects/$projectId',
  name: ({ projectId }) => nameFrom(getGetProjectQueryOptions(Number(projectId)), ({ name }) => name),
}

export const sectionsStep: Step = { to: '/settings/sections', text: 'sections-title' }
