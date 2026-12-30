import type { QueryClient } from '@tanstack/react-query'
import { createRouter, type ParsedLocation, type RouterHistory } from '@tanstack/react-router'
import { rememberPage } from '@/access/pageAfterSignIn'
import { NotFound } from '@/app/NotFound'
import { RouteError } from '@/app/RouteError'
import { currentDestination } from '@/app/destinations'
import { onExpiredSession } from '@/app/expiredSession'
import { announceLoadingOf, forgetLoadingOfLeftPage } from '@/hooks/loadingAnnouncement'
import { countPress } from '@/lib/aheadOfPress'
import type { StartAndEnd } from '@/lib/dayOrTime'
import { startPageClock } from '@/lib/pageClock'
import { type ShownPage, shownPageOf } from '@/lib/shownPage'
import { resetOverviewViewOutside } from '@/participation/overviewStore'
import { memberListSearch, resetMemberList } from '@/roster/memberListStore'
import { routeTree } from './routeTree.gen'

export type RouterContext = { queryClient: QueryClient; shownPage: () => ShownPage | undefined; rememberPage: (location: ParsedLocation) => void; memberListSearch: typeof memberListSearch }

function gatheringOf(page: { routeId: string; params: object; search: object } | undefined): number | undefined {
  if (page && 'gatheringId' in page.params) return Number(page.params.gatheringId)
  if (page?.routeId === '/_organizer/projects/$projectId/line-up/' && 'gathering' in page.search) return Number(page.search.gathering)
  return undefined
}

export function createAppRouter(queryClient: QueryClient, history?: RouterHistory) {
  const router = createRouter({
    routeTree,
    history,
    context: { queryClient, shownPage: (): ShownPage | undefined => shownPageOf(router), rememberPage: (location: ParsedLocation): void => rememberPage(router, location), memberListSearch },
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: NotFound,
    notFoundMode: 'root',
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    defaultPreloadGcTime: 0,
    defaultStaleReloadMode: 'blocking',
    defaultGcTime: 0,
    defaultPendingMs: 1030,
    defaultPendingMinMs: 500,
  })
  let openedPath: string | undefined
  let loadingEntry: number | undefined
  router.subscribe('onBeforeNavigate', ({ toLocation }) => {
    countPress()
    const { __TSR_index: entry } = toLocation.state
    const redirected = entry === loadingEntry
    loadingEntry = entry
    if (toLocation.pathname === openedPath) return
    openedPath = toLocation.pathname
    if (!redirected) startPageClock()
    announceLoadingOf(openedPath)
  })
  onExpiredSession(queryClient, router)
  router.subscribe('onResolved', ({ toLocation }) => {
    loadingEntry = undefined
    forgetLoadingOfLeftPage()
    if (currentDestination(toLocation.pathname)?.to !== '/members') resetMemberList()
    resetOverviewViewOutside(gatheringOf(router.state.matches.at(-1)))
  })
  return router
}

declare module '@tanstack/react-router' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation needs an interface
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }

  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation needs an interface
  interface HistoryState {
    /** The name of a member, section or project or the title of a gathering just deleted, which the list it returns to names in its alert. */
    deleted?: string
    /** The number of members of a section just deleted, who now have no section, which the list of sections names in its alert. */
    deletedMembers?: number
    /** The name of a section or project just saved, which the page it opens names in its alert. */
    saved?: string
    /** The gathering just created from the page of a project, changed from a row of a list or saved from the step "Check the change", which the page of the project, the gathering list or the overview of the gathering names in its alert. After a new gathering the page of the project also names the number of members who stand at it, if that number is known. */
    savedGathering?: StartAndEnd & { title: string; invitationCount?: number }
    /** The ticks, search and view that an entry of the choice of members to invite starts with. Later changes live in the session storage, or here when the browser refuses to write to it. */
    invite?: { ticked: string[]; search: string; view: 'all' | 'selected' }
    /** Whether the step "Check" of the invitation was opened from the step "Choice", so that going back returns to that entry. */
    checkFromChoice?: boolean
    inviteFlow?: string
    /** The number of members just invited, which the overview of the gathering or the page of the project names in its alert. */
    invited?: number
    /** The number of members just added to a line-up who gained an invitation that is not notified at one gathering or more and the number of members just taken out of it, which the page of the project or the overview of the gathering names in its alert. */
    lineUpSaved?: { joined: number; removed: number }
    /** The name of a member just taken out of the line-up of a project, which the page of the project names in its alert. */
    lineUpRemoved?: string
    /** The name of a member the project just stopped asking, which the page of the project names in its alert. */
    askedStopped?: string
    /** The name of a member just taken off a gathering, which the overview of the gathering names in its alert. */
    takenOff?: string
    /** The number of members just taken off a gathering and taken back there, which the overview of the gathering names in its alert. */
    gatheringLineUpSaved?: { takenOff: number; takenBack: number }
  }
}
