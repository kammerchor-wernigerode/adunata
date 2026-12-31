// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import type { InvitationPage, ProjectPage } from '@/api/generated/model'
import { resultRendered } from '@/lib/resultRendered'
import { failure } from '@/testing/answers'
import { confirmQuestion, renderApp } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { lastStateText, lastStateWarning, lastStateWarnings, retryIn, warningAbovePage, warningBelow } from '@/testing/lastState'
import { concert, inProject, oratorio, row, serveRecords, totals } from '@/testing/records'
import { setupApiServer } from '@/testing/server'
import { isLocked, showSignsAtOnce } from '@/testing/signs'

const server = setupApiServer()

showSignsAtOnce()

const noAnswer = () => HttpResponse.error()
const accepted = () => new HttpResponse(null, { status: 204 })
const askedMember = { memberId: 1, firstName: 'Ada', lastName: 'Lovelace', active: true, declineCount: 0 }

function failing(...paths: string[]) {
  server.use(...paths.map((path) => http.get(path, failure)))
}

function openPage(path: string) {
  serveRecords(server)
  return renderApp(path)
}

function areaHeading(name: string | RegExp) {
  return screen.findByRole('heading', { level: 2, name })
}

function mainHeading() {
  return screen.getByRole('heading', { level: 1 })
}

describe('place of the warning about the last state', () => {
  it('is below the heading of the line-up when only that fails to load again', async () => {
    const { queryClient } = openPage('/projects/7')
    const heading = await areaHeading('Line-up (1)')
    await screen.findByRole('link', { name: /Clara Schumann/ })
    failing('*/api/projects/7/line-up')
    await act(() => queryClient.invalidateQueries())
    await warningBelow(heading)
    expect(screen.getByRole('link', { name: /Clara Schumann/ })).toBeTruthy()
  })

  it('is below the heading of the responses, which stay, and names the area for a screen reader only', async () => {
    const { queryClient } = openPage('/gatherings/5')
    const heading = await areaHeading('0 of 1 have answered')
    await screen.findByRole('link', { name: 'Clara Schumann' })
    failing('*/api/gatherings/5/overview')
    await act(() => queryClient.invalidateQueries())
    const warning = await warningBelow(heading)
    expect(screen.getByRole('link', { name: 'Clara Schumann' })).toBeTruthy()
    const region = screen.getAllByRole('alert').find((alert) => alert.textContent !== '')!
    expect(region.textContent).toBe(`Responses: ${lastStateText}`)
    expect(region.className).toContain('sr-only')
    expect(within(region).queryByRole('button')).toBeNull()
    expect(within(region).queryByRole('status')).toBeNull()
    expect(warning.closest('[role="alert"]')).toBeNull()
  })

  it.each([
    ['two areas fail', '/gatherings/6', ['*/api/gatherings/6/overview', '*/api/gatherings/6/line-up']],
    ['the gathering fails', '/gatherings/5', ['*/api/gatherings/5']],
    ['the gathering and one area fail', '/gatherings/5', ['*/api/gatherings/5', '*/api/gatherings/5/overview']],
  ])('is above the page of a gathering and in no area when %s', async (_, path, paths) => {
    const { queryClient } = openPage(path)
    await screen.findByRole('link', { name: 'Clara Schumann' })
    failing(...paths)
    await act(() => queryClient.invalidateQueries())
    await warningAbovePage()
    expect(screen.getByRole('link', { name: 'Clara Schumann' })).toBeTruthy()
  })

  it('is below the heading of the responses alone when two areas need the overview that fails', async () => {
    const { queryClient } = openPage('/gatherings/5')
    const heading = await areaHeading('0 of 1 have answered')
    expect(await screen.findByText('Every active member is invited.')).toBeTruthy()
    failing('*/api/gatherings/5/overview')
    await act(() => queryClient.invalidateQueries())
    await warningBelow(heading)
    expect(lastStateWarnings()).toHaveLength(1)
    expect(screen.getByText('Every active member is invited.')).toBeTruthy()
  })

  it('is above the page when responses fail that show no heading', async () => {
    serveRecords(server)
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows: [], sections: [], cancellationMails: 0, leftToInvite: 0, totals: { ...totals, pending: 0 } })))
    const { queryClient } = renderApp('/gatherings/5')
    await areaHeading('Nobody invited yet')
    expect(screen.queryByRole('heading', { level: 2, name: /have answered/ })).toBeNull()
    failing('*/api/gatherings/5/overview')
    await act(() => queryClient.invalidateQueries())
    await warningAbovePage()
  })

  it('is above the page of a cancelled gathering to which nobody was invited', async () => {
    serveRecords(server)
    server.use(
      http.get('*/api/gatherings/5', () => HttpResponse.json({ ...concert, cancelled: true })),
      http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows: [], sections: [], cancellationMails: 0, leftToInvite: 0, totals: { ...totals, pending: 0 } })),
    )
    const { queryClient } = renderApp('/gatherings/5')
    await screen.findByText('Nobody is at this gathering.')
    failing('*/api/gatherings/5/overview')
    await act(() => queryClient.invalidateQueries())
    await warningAbovePage()
    expect(screen.getByText('Nobody is at this gathering.')).toBeTruthy()
  })
})

describe('retry from the warning about the last state', () => {
  it('loads what is out of date and leads to the main heading', async () => {
    const { queryClient } = openPage('/gatherings/5')
    await screen.findByRole('link', { name: 'Clara Schumann' })
    failing('*/api/gatherings/5')
    await act(() => queryClient.invalidateQueries())
    const warning = await warningAbovePage()
    const gathering = heldRequest('*/api/gatherings/5')
    const overview = heldRequest('*/api/gatherings/5/overview')
    server.use(gathering.handler, overview.handler)
    await userEvent.click(retryIn(warning))
    await gathering.asked()
    expect(lastStateWarnings()).toHaveLength(1)
    gathering.answer(HttpResponse.json({ ...concert, title: 'Concert in May' }))
    await waitFor(() => expect(lastStateWarnings()).toHaveLength(0))
    await waitFor(() => expect(document.activeElement).toBe(mainHeading()))
    expect(mainHeading().textContent).toBe('Concert in May')
    expect(overview.count()).toBe(0)
  })

  it('leads to the heading of the area for a warning below it', async () => {
    const { queryClient } = openPage('/gatherings/5')
    await screen.findByRole('link', { name: 'Clara Schumann' })
    const heading = await areaHeading('0 of 1 have answered')
    failing('*/api/gatherings/5/overview')
    await act(() => queryClient.invalidateQueries())
    const warning = await warningBelow(heading)
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows: [row], sections: [], cancellationMails: 0, leftToInvite: 0, totals })))
    await userEvent.click(retryIn(warning))
    await waitFor(() => expect(lastStateWarnings()).toHaveLength(0))
    await waitFor(() => expect(document.activeElement?.id).toBe('overview-answered'))
  })

  it.each([
    { path: '/gatherings/6', first: '/api/gatherings/6/line-up', last: '/api/gatherings/6/overview', area: '0 of 1 have answered' },
    { path: '/projects/7', first: '/api/projects/7/gatherings', last: '/api/projects/7/line-up', area: 'Line-up (1)' },
    { path: '/settings', first: '/api/sections', last: '/api/settings', area: 'Details and rules' },
    { path: '/projects/7/members/2', first: '/api/projects/7', last: '/api/projects/7/gatherings', area: 'Link to the project' },
    { path: '/gatherings/6/invitations/40', first: '/api/gatherings/6', last: '/api/gatherings/6/line-up', area: 'This gathering' },
  ])('keeps the warning above $path and its focus until the last answer, which moves both into the area that fails again', async ({ path, first, last, area }) => {
    serveRecords(server)
    server.use(http.get('*/api/projects/7/line-up/2', () => HttpResponse.json({ ...inProject, asked: true, declines: [], gatherings: [] })))
    const { queryClient } = renderApp(path)
    const heading = await areaHeading(area)
    const [firstQuery, lastQuery] = [first, last].map((address) => queryClient.getQueryCache().find<{ data: object }>({ queryKey: [address] })!)
    await waitFor(() => expect([firstQuery!.state.status, lastQuery!.state.status]).toEqual(['success', 'success']))
    const loaded = firstQuery!.state.data!.data
    failing(`*${first}`, `*${last}`)
    await act(() => queryClient.invalidateQueries())
    const warning = await warningAbovePage()
    const [firstRequest, lastRequest] = [heldRequest(`*${first}`), heldRequest(`*${last}`)]
    server.use(firstRequest.handler, lastRequest.handler)
    const retry = retryIn(warning)
    await userEvent.click(retry)
    await Promise.all([firstRequest.asked(), lastRequest.asked()])
    firstRequest.answer(HttpResponse.json(loaded))
    await waitFor(() => expect(firstQuery!.state.status).toBe('success'))
    await act(resultRendered)
    expect(lastStateWarnings()).toEqual([warning])
    expect(document.activeElement).toBe(retry)
    lastRequest.answer(failure())
    await waitFor(() => expect(document.contains(warning)).toBe(false))
    const below = await warningBelow(heading)
    await waitFor(() => expect(document.activeElement).toBe(retryIn(below)))
  })

  it.each(['/members', '/settings/sections', '/settings/sections/3'])(
    'takes the focus from "Try again" in place of the list on %s when only the last state fails again',
    async (path) => {
      serveRecords(server)
      const members = [{ id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }]
      failing('*/api/members')
      const { queryClient } = renderApp(path)
      const [retry] = await screen.findAllByRole('button', { name: 'Try again' })
      failing('*/api/sections')
      await act(() => queryClient.invalidateQueries())
      server.use(http.get('*/api/members', () => HttpResponse.json(members)))
      await userEvent.click(retry!)
      await waitFor(() => expect(document.contains(retry!)).toBe(false))
      const warning = await warningAbovePage()
      await waitFor(() => expect(document.activeElement).toBe(retryIn(warning)))
    },
  )
})

describe('retry from the warning about the last state of a page that gives way to the same page of another record or link', () => {
  const [link, otherLink] = ['f'.repeat(64), 'e'.repeat(64)]
  const byInvitation: InvitationPage = {
    firstName: 'Clara',
    gathering: { title: 'Concert', places: [], placesProbable: false, daysProbable: false, description: null, start: { date: '2099-03-12' }, end: { date: '2099-03-14' }, projectNames: [] },
    state: 'begun',
    response: null,
    attendees: null,
    calendar: true,
    instanceTimeZone: 'Europe/Berlin',
  }
  const byProject: ProjectPage = { name: 'Weihnachtsoratorium', description: null, firstName: 'Clara', inLineUp: true, gatherings: [], instanceTimeZone: 'Europe/Berlin' }

  afterEach(() => window.history.replaceState(null, '', '/'))

  const pages = [
    { page: 'project', first: '/projects/7', second: '/projects/8', request: '*/api/sections', body: [] },
    { page: 'personal link', first: `/invitation#${link}`, second: `/invitation#${otherLink}`, request: '*/api/invitation', body: byInvitation },
    { page: 'link to a project', first: `/project#${link}`, second: `/project#${otherLink}`, request: '*/api/project', body: byProject },
  ]

  async function leaveDuringRetry({ first, second, request }: (typeof pages)[number]) {
    serveRecords(server)
    server.use(
      http.get('*/api/invitation', () => HttpResponse.json(byInvitation)),
      http.get('*/api/project', () => HttpResponse.json(byProject)),
      http.get('*/api/projects/8', () => HttpResponse.json({ ...oratorio, id: 8 })),
      ...['line-up', 'asked', 'shortlist'].map((list) => http.get(`*/api/projects/8/${list}`, () => HttpResponse.json([]))),
      http.get('*/api/projects/8/gatherings', () => HttpResponse.json({ upcoming: [], pastAndCancelled: [] })),
    )
    window.history.replaceState(null, '', first)
    const { router, queryClient } = renderApp(first)
    const open = (href: string) =>
      act(async () => {
        await router.navigate({ href })
        window.history.replaceState(null, '', href)
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      })
    await screen.findByRole('heading', { level: 1 })
    await open(second)
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    await open(first)
    failing(request)
    await act(() => queryClient.invalidateQueries({ refetchType: 'all' }))
    const left = heldRequest(request)
    server.use(left.handler)
    await userEvent.click(retryIn(await lastStateWarning()))
    await left.asked()
    failing(request)
    await open(second)
    await waitFor(() => expect(queryClient.isFetching()).toBeLessThan(2))
    return { left, retry: retryIn(await lastStateWarning()) }
  }

  it.each(pages)('leaves "Try again" of the next $page free to run', async (page) => {
    const { left, retry } = await leaveDuringRetry(page)
    expect(isLocked(retry)).toBe(false)
    const shown = heldRequest(page.request)
    server.use(shown.handler)
    await userEvent.click(retry)
    await shown.asked()
    left.answer(HttpResponse.json(page.body))
    await act(resultRendered)
    expect(isLocked(retry)).toBe(true)
    shown.answer(HttpResponse.json(page.body))
    await waitFor(() => expect(lastStateWarnings()).toHaveLength(0))
  })

  it.each(pages)('does not move the focus on the next $page once it ends', async (page) => {
    const { left } = await leaveDuringRetry(page)
    const focused = document.activeElement
    left.answer(HttpResponse.json(page.body))
    await act(resultRendered)
    await act(resultRendered)
    expect(document.activeElement).toBe(focused)
  })
})

describe('warning about the last state after an action that changes the shown rows', () => {
  it.each([
    { action: 'a resend', loads: 1, act: () => confirmQuestion('Send invitation to Clara Schumann', 'Send invitation') },
    { action: 'the cancellation', loads: 2, act: () => confirmQuestion('Cancel gathering') },
  ])('stays after $action until the responses have loaded', async ({ loads, act: press }) => {
    const { queryClient } = openPage('/gatherings/5')
    const heading = await areaHeading('0 of 1 have answered')
    failing('*/api/gatherings/5/overview')
    await act(() => queryClient.invalidateQueries())
    await warningBelow(heading)
    const overview = heldRequest('*/api/gatherings/5/overview')
    server.use(http.post('*/api/invitations/40/resend', accepted), http.post('*/api/gatherings/5/cancellation', accepted), overview.handler)
    await press()
    await waitFor(() => expect(overview.count()).toBe(loads))
    await act(resultRendered)
    expect(screen.queryByText('mail failed')).toBeNull()
    expect(lastStateWarnings()).toHaveLength(1)
    overview.answer(HttpResponse.json({ rows: [row], sections: [], cancellationMails: 0, leftToInvite: 0, totals }))
    await waitFor(() => expect(lastStateWarnings()).toHaveLength(0))
  })

  it('stays after new invitations until the responses have loaded', async () => {
    const { queryClient, router } = openPage('/gatherings/5')
    await areaHeading('0 of 1 have answered')
    await act(() => router.navigate({ href: '/gatherings/5/invite' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    failing('*/api/gatherings/5/overview')
    await act(() => queryClient.invalidateQueries({ refetchType: 'all' }))
    const overview = heldRequest('*/api/gatherings/5/overview')
    server.use(http.post('*/api/gatherings/5/invitations', () => HttpResponse.json({ count: 1 }, { status: 201 })), overview.handler)
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await screen.findByText('One member invited.')
    await overview.asked()
    expect(lastStateWarnings()).toHaveLength(1)
    overview.answer(HttpResponse.json({ rows: [row], sections: [], cancellationMails: 0, leftToInvite: 0, totals }))
    await waitFor(() => expect(lastStateWarnings()).toHaveLength(0))
  })
})

describe('page with input that fails to load again', () => {
  it('keeps the changed field of a form and shows the warning above the page', async () => {
    const { queryClient } = openPage('/members/2')
    const field = await screen.findByLabelText<HTMLInputElement>('First name')
    await userEvent.type(field, ' Josephine')
    server.use(http.get('*/api/members', noAnswer))
    await act(() => queryClient.invalidateQueries())
    await warningAbovePage()
    expect(document.contains(field)).toBe(true)
    expect(field.value).toBe('Clara Josephine')
    expect(document.activeElement).toBe(field)
  })

  it('keeps the form of a gathering whose counts fail to load again', async () => {
    const { queryClient } = openPage('/gatherings/5/edit')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Weihnachtsoratorium/ }))
    server.use(http.get('*/api/gatherings/5/counts', noAnswer))
    await act(() => queryClient.invalidateQueries())
    await warningAbovePage()
    expect(screen.getByRole('checkbox', { name: /Weihnachtsoratorium/, checked: true })).toBeTruthy()
  })

  it.each([
    { record: 'gathering', path: '/gatherings/5/invite', failingPath: '*/api/gatherings/5', member: /Ada/ },
    { record: 'project', path: '/projects/7/invite', failingPath: '*/api/projects/7', member: /Ada/ },
  ])('keeps the step "Check the invitation" when its address is opened again and the $record fails', async ({ path, failingPath, member }) => {
    const { router, queryClient } = openPage(path)
    await userEvent.click(await screen.findByRole('checkbox', { name: member }))
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('heading', { level: 1, name: 'Check the invitation' })
    failing(failingPath)
    await queryClient.invalidateQueries({ refetchType: 'none' })
    await act(() => router.navigate({ href: router.state.location.href, state: (previous) => previous }))
    await warningAbovePage()
    expect(mainHeading().textContent).toBe('Check the invitation')
  })
})

describe('area of a project that fails on the first load', () => {
  it('keeps the actions of the line-up and the asked members', async () => {
    serveRecords(server)
    server.use(
      http.get('*/api/projects/7/line-up', failure),
      http.get('*/api/projects/7/asked', () => HttpResponse.json([askedMember])),
    )
    renderApp('/projects/7')
    const section = (await areaHeading('Line-up')).closest('section')!
    expect(await within(section).findByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(within(section).getByRole('link', { name: 'Invite members' })).toBeTruthy()
    expect(within(section).getByRole('link', { name: 'Set line-up' })).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Asked (1)' }))
    expect(screen.getByRole('link', { name: 'Ada Lovelace' })).toBeTruthy()
    expect(lastStateWarnings()).toHaveLength(0)
  })
})
