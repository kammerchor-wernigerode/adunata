// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { failure } from '@/testing/answers'
import { renderApp } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { lastStateText, lastStateWarnings, retryIn, warningAbovePage, warningBelow } from '@/testing/lastState'
import { concert, row, serveRecords, totals } from '@/testing/records'
import { setupApiServer } from '@/testing/server'
import { showSignsAtOnce } from '@/testing/signs'

const server = setupApiServer()

showSignsAtOnce()

const noAnswer = () => HttpResponse.error()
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
    ['two areas fail', ['*/api/gatherings/5/overview', '*/api/gatherings/5/invitations']],
    ['the gathering fails', ['*/api/gatherings/5']],
    ['the gathering and one area fail', ['*/api/gatherings/5', '*/api/gatherings/5/overview']],
  ])('is above the page of a gathering and in no area when %s', async (_, paths) => {
    const { queryClient } = openPage('/gatherings/5')
    await screen.findByRole('link', { name: 'Clara Schumann' })
    failing(...paths)
    await act(() => queryClient.invalidateQueries())
    await warningAbovePage()
    expect(screen.getByRole('link', { name: 'Clara Schumann' })).toBeTruthy()
  })

  it('is above the page when responses fail that show no heading', async () => {
    serveRecords(server)
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows: [], sections: [], cancellationMails: 0, totals })))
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
      http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows: [], sections: [], cancellationMails: 0, totals })),
    )
    const { queryClient } = renderApp('/gatherings/5')
    await screen.findByText('Nobody was invited.')
    failing('*/api/gatherings/5/overview')
    await act(() => queryClient.invalidateQueries())
    await warningAbovePage()
    expect(screen.getByText('Nobody was invited.')).toBeTruthy()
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
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows: [row], sections: [], cancellationMails: 0, totals })))
    await userEvent.click(retryIn(warning))
    await waitFor(() => expect(lastStateWarnings()).toHaveLength(0))
    await waitFor(() => expect(document.activeElement?.id).toBe('overview-answered'))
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
