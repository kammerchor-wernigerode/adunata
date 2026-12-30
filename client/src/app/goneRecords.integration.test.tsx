// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { getListInvitationsQueryKey } from '@/api/generated/api'
import type { JoinCheck } from '@/api/generated/model'
import { failure, gone, refusal } from '@/testing/answers'
import { confirmQuestion, openQuestion, renderApp } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { lastStateWarning, retryIn } from '@/testing/lastState'
import { concert, atGathering, row, serveRecords, totals } from '@/testing/records'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

function mainHeading() {
  return screen.getByRole('heading', { level: 1 })
}

function textsAbout(text: string) {
  return screen.queryAllByText(text, { exact: false, selector: '[data-slot="alert"] *' })
}

function watchFor(text: string) {
  let named = false
  const observer = new MutationObserver(() => (named ||= textsAbout(text).length > 0))
  observer.observe(document.body, { childList: true, subtree: true })
  onTestFinished(() => observer.disconnect())
  return () => named
}

const unauthorized = () => new HttpResponse(null, { status: 401 })

async function change(field: HTMLElement) {
  if (field.getAttribute('role') === 'checkbox') await userEvent.click(field)
  else await userEvent.type(field, ' changed')
}

function inputOf(field: HTMLElement) {
  return field instanceof HTMLInputElement ? field.value : field.getAttribute('aria-checked')
}

const toGatherings = { link: 'To the gatherings', href: '/gatherings' }
const ofGathering = { record: 'gathering', text: 'This gathering no longer exists.', ...toGatherings }
const ofProject = { record: 'project', text: 'This project no longer exists.', ...toGatherings }
const ofMember = { record: 'member', text: 'This member no longer exists.', link: 'To the members', href: '/members' }
const ofSection = { record: 'section', text: 'This section no longer exists.', link: 'To the sections', href: '/settings/sections' }
const ofInvitation = { record: 'invitation', text: 'This member no longer stands at this gathering.', link: 'To the gathering', href: '/gatherings/5' }

const field = (label: string) => () => screen.findByLabelText(label)
const checkbox = (name: RegExp) => () => screen.findByRole('checkbox', { name })

const pagesWithInput = [
  { path: '/members/2', input: field('First name'), ...ofMember },
  { path: '/settings/sections/3', input: field('Name'), ...ofSection },
  { path: '/gatherings/5/edit', input: field('Title'), ...ofGathering },
  { path: '/projects/7/edit', input: field('Name'), ...ofProject },
  { path: '/projects/7/line-up', input: checkbox(/Clara/), ...ofProject },
  { path: '/gatherings/6/line-up', input: checkbox(/Clara/), ...ofGathering },
  { path: '/projects/7/invite', input: checkbox(/Ada/), ...ofProject },
  { path: '/gatherings/5/invite', input: checkbox(/Ada/), ...ofGathering },
]

describe('page with input whose record disappears', () => {
  it.each(pagesWithInput)('keeps the input of $path and names the record above the main heading without moving the focus', async ({ path, input, record, text, link, href }) => {
    const deleted = serveRecords(server)
    const { queryClient } = renderApp(path)
    const control = await input()
    await change(control)
    const entered = inputOf(control)
    const focused = document.activeElement
    deleted.add(record)
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(textsAbout(text)).toHaveLength(1))
    const alert = textsAbout(text)[0]!.closest('[role="alert"]')!
    expect(alert.compareDocumentPosition(mainHeading()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(alert as HTMLElement).getByRole('link', { name: link }).getAttribute('href')).toBe(href)
    expect(document.contains(control)).toBe(true)
    expect(inputOf(control)).toBe(entered)
    expect(document.activeElement).toBe(focused)
  })

  it.each([
    ['the member was taken out', ofInvitation],
    ['the gathering was deleted', ofGathering],
  ])('keeps the comment on the page of one invitation when %s', async (_, { record, text, link, href }) => {
    const deleted = serveRecords(server)
    const { queryClient } = renderApp('/gatherings/5/invitations/40')
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    const comment = screen.getByLabelText<HTMLTextAreaElement>(/Comment/)
    await userEvent.type(comment, 'On tour')
    deleted.add(record)
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(textsAbout(text)).toHaveLength(1))
    expect(within(textsAbout(text)[0]!.closest<HTMLElement>('[role="alert"]')!).getByRole('link', { name: link }).getAttribute('href')).toBe(href)
    expect(comment.value).toBe('On tour')
  })

  it.each([...pagesWithInput, { path: '/gatherings/5/invitations/40', input: field('Comment (optional)'), ...ofGathering }, { path: '/gatherings/5/invitations/40', input: field('Comment (optional)'), ...ofInvitation }])(
    'keeps the input of $path when its address is opened again after the $record is gone',
    async ({ path, input, record, text }) => {
      const deleted = serveRecords(server)
      const { router, queryClient } = renderApp(path)
      if (path.includes('/invitations/')) await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
      const control = await input()
      await change(control)
      const entered = inputOf(control)
      deleted.add(record)
      await queryClient.invalidateQueries({ refetchType: 'none' })
      await act(() => router.navigate({ to: path }))
      await waitFor(() => expect(textsAbout(text)).toHaveLength(1))
      expect(textsAbout(text)[0]!.compareDocumentPosition(mainHeading()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(document.contains(control)).toBe(true)
      expect(inputOf(control)).toBe(entered)
    },
  )

  it.each([
    ['/gatherings/5/invite', '*/api/gatherings/5/invitations', 'gathering'],
    ['/projects/7/invite', '*/api/projects/7/asked', 'project'],
  ])('moves the focus to the main heading of the page for a missing record when "Try again" on %s finds the record gone', async (path, address, record) => {
    const deleted = serveRecords(server)
    server.use(http.get(address, failure, { once: true }))
    renderApp(path)
    const retry = await screen.findByRole('button', { name: 'Try again' })
    deleted.add(record)
    await userEvent.click(retry)
    expect(await screen.findByText(`Perhaps the ${record} was deleted.`)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(mainHeading()))
  })

  it.each([
    ['/gatherings/5/invite', '*/api/gatherings/5/invitations', 'gathering'],
    ['/projects/7/invite', '*/api/projects/7/asked', 'project'],
  ])('asks for the gatherings again behind "To the gatherings" when %s finds its record gone', async (path, address, record) => {
    const deleted = serveRecords(server)
    server.use(http.get(address, failure, { once: true }))
    renderApp(path)
    const retry = await screen.findByRole('button', { name: 'Try again' })
    deleted.add(record)
    await userEvent.click(retry)
    const link = await screen.findByRole('link', { name: 'To the gatherings' })
    const gatherings = heldRequest('*/api/gatherings')
    server.use(gatherings.handler)
    await userEvent.click(link)
    await gatherings.asked()
    gatherings.answer(HttpResponse.json({ upcoming: [], past: [], projects: [] }))
    await waitFor(() => expect(mainHeading().textContent).toBe('Gatherings'))
  })

  it('moves the focus to the main heading when "Try again" in the warning finds the record gone', async () => {
    const deleted = serveRecords(server)
    const { queryClient } = renderApp('/gatherings/5/edit')
    await screen.findByLabelText('Title')
    server.use(http.get('*/api/gatherings/5', failure, { once: true }))
    await act(() => queryClient.invalidateQueries())
    const warning = await lastStateWarning()
    deleted.add('gathering')
    await userEvent.click(retryIn(warning))
    await waitFor(() => expect(textsAbout(ofGathering.text)).toHaveLength(1))
    await waitFor(() => expect(document.activeElement).toBe(mainHeading()))
  })

  it.each([
    ['/members/2', '*/api/members/2', ofMember],
    ['/settings/sections/3', '*/api/sections/3', ofSection],
    ['/projects/7/edit', '*/api/projects/7', ofProject],
    ['/gatherings/5/edit', '*/api/gatherings/5', ofGathering],
  ])('names the record only once on %s when a reload follows a refused save', async (path, address, { record, text, link }) => {
    const deleted = serveRecords(server)
    server.use(http.put(address, gone))
    const { queryClient } = renderApp(path)
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    const alert = await screen.findByText(text, { exact: false, selector: '[data-slot="alert"] *' })
    expect(within(alert).getByRole('link', { name: link })).toBeTruthy()
    deleted.add(record)
    await act(() => queryClient.invalidateQueries())
    expect(textsAbout(text)).toEqual([alert])
  })

  it.each([
    ['member', '/members/2', '*/api/members/2', 'Delete member', '/members', 'Clara Schumann was deleted.', ofMember.text],
    ['section', '/settings/sections/3', '*/api/sections/3', 'Delete section', '/settings/sections', /Alto was deleted/, ofSection.text],
  ])('never calls a %s missing that the organizer deletes there', async (record, path, address, action, list, notice, text) => {
    const deleted = serveRecords(server)
    server.use(
      http.delete(address, () => {
        deleted.add(record)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { router, queryClient } = renderApp(path)
    await openQuestion(action)
    const wasNamed = watchFor(text)
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: action }))
    void queryClient.invalidateQueries()
    await screen.findByText(notice)
    expect(router.state.location.pathname).toBe(list)
    expect(wasNamed()).toBe(false)
  })

  it('never calls an invitation missing that the organizer takes off the gathering there', async () => {
    const deleted = serveRecords(server)
    server.use(
      http.post('*/api/gatherings/6/line-up', () => {
        deleted.add('invitation')
        return HttpResponse.json({ takenOff: 1, takenBack: 0 })
      }),
    )
    const { router, queryClient } = renderApp('/gatherings/6/invitations/40')
    await openQuestion('Take off this gathering: Clara Schumann')
    const lineUp = heldRequest('*/api/gatherings/6/line-up')
    server.use(lineUp.handler)
    const wasNamed = watchFor(ofInvitation.text)
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Take off this gathering' }))
    await lineUp.asked()
    await waitFor(() => expect(queryClient.getQueryData<{ data: { rows: unknown[] } }>(['/api/gatherings/6/overview'])?.data.rows).toEqual([]))
    lineUp.answer(HttpResponse.json([{ ...atGathering, takenOut: true }]))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/6'))
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal' })
    expect(wasNamed()).toBe(false)
  })

  it('offers no retry beside the text when the gathering of a project was deleted', async () => {
    const deleted = serveRecords(server)
    const { queryClient } = renderApp('/gatherings/6/invitations/40')
    await screen.findByRole('button', { name: 'Take off this gathering: Clara Schumann' })
    deleted.add('gathering')
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(textsAbout(ofGathering.text)).toHaveLength(1))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Take off this gathering: Clara Schumann' })).toBeNull())
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('keeps who is invited on /gatherings/5/invite when the deleted gathering answers after its empty list of invitations', async () => {
    const deleted = serveRecords(server)
    const invitation = { id: 40, memberId: 2, firstName: 'Clara', lastName: 'Schumann', linkActive: true, notified: true }
    server.use(http.get('*/api/gatherings/5/invitations', () => HttpResponse.json(deleted.has('gathering') ? [] : [invitation])))
    const { queryClient } = renderApp('/gatherings/5/invite')
    await screen.findByText('invited')
    const gathering = heldRequest('*/api/gatherings/5')
    server.use(gathering.handler)
    deleted.add('gathering')
    const reload = act(() => queryClient.invalidateQueries())
    await gathering.asked()
    await waitFor(() => expect(queryClient.getQueryData(getListInvitationsQueryKey(5))).toMatchObject({ data: [] }))
    gathering.answer(gone())
    await reload
    await waitFor(() => expect(textsAbout(ofGathering.text)).toHaveLength(1))
    expect(screen.getByText('invited')).toBeTruthy()
    expect(screen.queryByRole('checkbox', { name: /Clara/ })).toBeNull()
  })

  it('keeps who is invited on /gatherings/5/invite when the deleted gathering fails to load beside its empty list of invitations', async () => {
    serveRecords(server)
    const invitation = { id: 40, memberId: 2, firstName: 'Clara', lastName: 'Schumann', linkActive: true, notified: true }
    server.use(http.get('*/api/gatherings/5/invitations', () => HttpResponse.json([invitation])))
    const { queryClient } = renderApp('/gatherings/5/invite')
    await screen.findByText('invited')
    server.use(
      http.get('*/api/gatherings/5', failure),
      http.get('*/api/gatherings/5/invitations', () => HttpResponse.json([])),
    )
    await act(() => queryClient.invalidateQueries())
    await lastStateWarning()
    expect(queryClient.getQueryData(getListInvitationsQueryKey(5))).toMatchObject({ data: [] })
    expect(screen.getByText('invited')).toBeTruthy()
    expect(screen.queryByRole('checkbox', { name: /Clara/ })).toBeNull()
  })

  it('shows the choice on /gatherings/5/invite when its first list of invitations loads while the gathering fails to load again', async () => {
    serveRecords(server)
    server.use(http.get('*/api/gatherings/5/invitations', failure))
    renderApp('/gatherings/5/invite')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    server.use(
      http.get('*/api/gatherings/5', failure),
      http.get('*/api/gatherings/5/invitations', () => HttpResponse.json([])),
    )
    await userEvent.click(retry)
    expect(await screen.findByRole('checkbox', { name: /Clara/ })).toBeTruthy()
    await lastStateWarning()
  })

  it('does not call an invitation missing when the session has ended', async () => {
    serveRecords(server)
    const { router, queryClient } = renderApp('/gatherings/5/invitations/40')
    const answer = await screen.findByRole('radio', { name: 'No' })
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue()
    server.use(http.get('*/api/gatherings/5/overview', unauthorized))
    await act(() => queryClient.invalidateQueries({ queryKey: ['/api/gatherings/5/overview'] }))
    expect(navigate).toHaveBeenCalledWith({ to: '/sign-in' })
    expect(document.contains(answer)).toBe(true)
    expect(textsAbout(ofInvitation.text)).toEqual([])
  })
})

describe('record that data below it finds gone', () => {
  it.each([
    ['/projects/7/line-up', '*/api/projects/7/line-up', 'project'],
    ['/projects/7/line-up', '*/api/projects/7/gatherings', 'project'],
    ['/gatherings/6/line-up', '*/api/gatherings/6/line-up', 'gathering'],
    ['/gatherings/6', '*/api/gatherings/6/overview', 'gathering'],
    ['/gatherings/5/invitations/40', '*/api/gatherings/5/overview', 'gathering'],
    ['/projects/7', '*/api/projects/7/asked', 'project'],
    ['/projects/7/members/2', '*/api/projects/7/gatherings', 'project'],
    ['/projects/7/invite', '*/api/projects/7/gatherings', 'project'],
    ['/projects/7/invite', '*/api/projects/7/line-up', 'project'],
    ['/projects/7/invite', '*/api/projects/7/asked', 'project'],
  ])('shows the page for a missing record at %s when only %s knows it', async (path, address, record) => {
    serveRecords(server)
    server.use(http.get(address, gone))
    renderApp(path)
    expect(await screen.findByText(`Perhaps the ${record} was deleted.`)).toBeTruthy()
    expect(mainHeading().textContent).toBe('This page does not exist')
    expect(screen.getByRole('link', { name: 'To the gatherings' }).getAttribute('href')).toBe('/gatherings')
  })

  it.each([
    ['/gatherings/5', '*/api/gatherings/5/overview', 'gathering'],
    ['/projects/7', '*/api/projects/7/line-up', 'project'],
    ['/projects/7', '*/api/projects/7/gatherings', 'project'],
  ])('shows that page at %s after "Try again" for %s', async (path, address, record) => {
    const deleted = serveRecords(server)
    const { queryClient } = renderApp(path)
    await screen.findByRole('link', { name: /Clara Schumann/ })
    server.use(http.get(address, failure, { once: true }))
    await act(() => queryClient.invalidateQueries())
    const warning = await lastStateWarning()
    deleted.add(record)
    await userEvent.click(retryIn(warning))
    expect(await screen.findByText(`Perhaps the ${record} was deleted.`)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('names the project and not its member when the project was deleted a moment after it loaded', async () => {
    const deleted = serveRecords(server)
    const { router } = renderApp('/projects/7')
    await screen.findByRole('link', { name: /Clara Schumann/ })
    deleted.add('project')
    await act(() => router.navigate({ to: '/projects/$projectId/members/$memberId', params: { projectId: '7', memberId: '2' } }))
    expect(await screen.findByText('Perhaps the project was deleted.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/7/members/2')
  })

  it('shows that page after "Resend" at a deleted gathering', async () => {
    const deleted = serveRecords(server)
    server.use(
      http.post('*/api/invitations/40/resend', () => {
        deleted.add('gathering')
        return gone()
      }),
    )
    renderApp('/gatherings/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Resend mail to Clara Schumann' }))
    expect(await screen.findByText('Perhaps the gathering was deleted.')).toBeTruthy()
  })
})

describe('action on a record that no longer exists', () => {
  it.each([
    ['/projects/7/line-up', '*/api/projects/7/line-up', ofProject.text],
    ['/gatherings/6/line-up', '*/api/gatherings/6/line-up', ofGathering.text],
  ])('keeps every tick on %s and names the record in the bar', async (path, address, text) => {
    serveRecords(server)
    server.use(http.post(address, gone))
    const { router } = renderApp(path)
    const tick = await screen.findByRole('checkbox', { name: /Clara/ })
    await userEvent.click(tick)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const alert = await screen.findByText(text, { exact: false, selector: '[data-slot="alert"] *' })
    expect(within(alert).getByRole('link', { name: 'To the gatherings' }).getAttribute('href')).toBe('/gatherings')
    expect(tick.getAttribute('aria-checked')).toBe('false')
    expect(router.state.location.pathname).toBe(path)
  })

  it.each([
    ['Cancel gathering', '/gatherings/5', http.post('*/api/gatherings/5/cancellation', gone), ofGathering.text],
    ['Remove from the line-up', '/projects/7/members/2', http.post('*/api/projects/7/line-up', gone), ofProject.text],
  ])('keeps the question of "%s" open with the text and the link', async (action, path, handler, text) => {
    serveRecords(server)
    server.use(handler)
    const { router } = renderApp(path)
    const question = await confirmQuestion(action)
    const alert = await within(question).findByText(text, { exact: false })
    expect(within(alert).getByRole('link', { name: 'To the gatherings' }).getAttribute('href')).toBe('/gatherings')
    expect(screen.getByRole('alertdialog')).toBe(question)
    expect(router.state.location.pathname).toBe(path)
  })
})

describe('action on a record below one that no longer exists', () => {
  it.each([
    ['Resend', http.post('*/api/invitations/40/resend', gone)],
    ['Revoke link', http.post('*/api/invitations/40/revocation', gone)],
    ['Save response', http.put('*/api/invitations/40/response', gone)],
  ])('names the deleted gathering after "%s" on the page of one invitation', async (action, handler) => {
    const deleted = serveRecords(server)
    server.use(handler)
    renderApp('/gatherings/5/invitations/40')
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    deleted.add('gathering')
    await userEvent.click(screen.getByRole('button', { name: action }))
    await waitFor(() => expect(textsAbout(ofGathering.text)).toHaveLength(1))
    expect(within(textsAbout(ofGathering.text)[0]!).getByRole('link', { name: 'To the gatherings' }).getAttribute('href')).toBe('/gatherings')
    expect(textsAbout(ofInvitation.text)).toEqual([])
  })

  it('keeps the text about the invitation when nobody knows whether the gathering is gone', async () => {
    serveRecords(server)
    server.use(http.post('*/api/invitations/40/resend', gone))
    renderApp('/gatherings/5/invitations/40')
    const resend = await screen.findByRole('button', { name: 'Resend' })
    server.use(http.get('*/api/gatherings/5', failure))
    await userEvent.click(resend)
    await waitFor(() => expect(textsAbout(ofInvitation.text)).toHaveLength(1))
  })
})

describe('"Cancel" after the record is known to be gone', () => {
  it('shows the page for a missing record after a refused save', async () => {
    const deleted = serveRecords(server)
    server.use(http.put('*/api/gatherings/5', gone))
    renderApp('/gatherings/5/edit')
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await screen.findByText(ofGathering.text, { exact: false })
    deleted.add('gathering')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByText('Perhaps the gathering was deleted.')).toBeTruthy()
    expect(mainHeading().textContent).toBe('This page does not exist')
  })

  it('shows the page for a missing record after the save from the dialog about the mail', async () => {
    const deleted = serveRecords(server)
    server.use(
      http.put('*/api/gatherings/5', async ({ request }) => ('notifyMembers' in ((await request.json()) as object) ? gone() : HttpResponse.json({ count: 1, replaces: false }, { status: 409 }))),
    )
    renderApp('/gatherings/5/edit')
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and send mail' }))
    await within(dialog).findByText(ofGathering.text, { exact: false })
    deleted.add('gathering')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByText('Perhaps the gathering was deleted.')).toBeTruthy()
    expect(mainHeading().textContent).toBe('This page does not exist')
  })

  it.each([
    ['the check of a join', false, gone],
    [
      'the save of a join',
      true,
      () => HttpResponse.json({ invitedCount: 1, projects: [{ id: 7, name: 'Weihnachtsoratorium', entering: 1, asked: 1, declined: 0, neverAnswered: 0, fromLineUp: 0, oldLink: false }], leaving: [], confirmation: 'first' } satisfies JoinCheck),
    ],
  ])('shows the page for a missing record after %s', async (_, inStep, check) => {
    const deleted = serveRecords(server)
    server.use(http.post('*/api/gatherings/5/join-check', check), http.put('*/api/gatherings/5', gone))
    renderApp('/gatherings/5/edit')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Weihnachtsoratorium/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    if (inStep) await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await screen.findByText(ofGathering.text, { exact: false })
    if (inStep) await userEvent.click(screen.getByRole('button', { name: 'Back to the form' }))
    deleted.add('gathering')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(await screen.findByText('Perhaps the gathering was deleted.')).toBeTruthy()
    expect(mainHeading().textContent).toBe('This page does not exist')
  })
})

const overviewOf = (...rows: object[]) => http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows, sections: [], cancellationMails: 0, totals }))

describe('resend to a member who no longer stands at the gathering', () => {
  it('names it above the list without a link and leads to the line with the count', async () => {
    const deleted = serveRecords(server)
    server.use(
      http.get('*/api/gatherings/5/overview', () =>
        HttpResponse.json({ rows: deleted.has('invitation') ? [{ ...row, invitationId: 41, firstName: 'Ada', lastName: 'Lovelace', mail: 'sent' }] : [row, { ...row, invitationId: 41, firstName: 'Ada', lastName: 'Lovelace', mail: 'sent' }], sections: [], cancellationMails: 0, totals }),
      ),
      http.post('*/api/invitations/40/resend', () => {
        deleted.add('invitation')
        return gone()
      }),
    )
    renderApp('/gatherings/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Resend mail to Clara Schumann' }))
    const text = await screen.findByText(ofInvitation.text)
    const region = text.closest<HTMLElement>('[role="alert"]')!
    expect(within(region).queryByRole('link')).toBeNull()
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Clara Schumann' })).toBeNull())
    expect(region.compareDocumentPosition(screen.getByRole('link', { name: 'Ada Lovelace' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText('1 invitation')))
  })

  it('names the reason and leads to the section of the invitations when nobody is left', async () => {
    const deleted = serveRecords(server)
    server.use(
      http.post('*/api/invitations/40/resend', () => {
        deleted.add('invitation')
        return gone()
      }),
    )
    renderApp('/gatherings/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Resend mail to Clara Schumann' }))
    expect(await screen.findByText(ofInvitation.text)).toBeTruthy()
    await waitFor(() => expect(document.activeElement?.id).toBe('invitations-heading'))
  })

  it('leads to the text about nobody when the gathering is cancelled', async () => {
    const deleted = serveRecords(server)
    server.use(
      http.get('*/api/gatherings/5', () => HttpResponse.json({ ...concert, cancelled: true })),
      http.post('*/api/invitations/40/cancellation-mail', () => {
        deleted.add('invitation')
        return gone()
      }),
    )
    renderApp('/gatherings/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Resend mail to Clara Schumann' }))
    expect(await screen.findByText(ofInvitation.text)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText('Nobody was invited.')))
  })

  it('takes the text away once the member is back although a member of the same name stands there', async () => {
    const namesake = { ...row, invitationId: 41, mail: 'sent' as const }
    serveRecords(server)
    server.use(
      overviewOf(row, namesake),
      http.post('*/api/invitations/40/resend', () => {
        server.use(overviewOf(namesake))
        return gone()
      }),
    )
    const { queryClient } = renderApp('/gatherings/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Resend mail to Clara Schumann' }))
    await waitFor(() => expect(screen.getAllByRole('link', { name: 'Clara Schumann' })).toHaveLength(1))
    expect(screen.getByText(ofInvitation.text)).toBeTruthy()
    server.use(overviewOf(namesake, { ...row, invitationId: 42 }))
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(screen.getAllByRole('link', { name: 'Clara Schumann' })).toHaveLength(2))
    expect(screen.queryByText(ofInvitation.text)).toBeNull()
  })

  it.each([
    ['under the same invitation', 40],
    ['under a new invitation', 42],
  ])('takes the text away once the member stands at the gathering again %s', async (_, invitationId) => {
    const deleted = serveRecords(server)
    server.use(
      http.post('*/api/invitations/40/resend', () => {
        deleted.add('invitation')
        return gone()
      }),
    )
    const { queryClient } = renderApp('/gatherings/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Resend mail to Clara Schumann' }))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Clara Schumann' })).toBeNull())
    expect(screen.getByText(ofInvitation.text)).toBeTruthy()
    server.use(http.get('*/api/gatherings/5/overview', () => HttpResponse.json({ rows: [{ ...row, invitationId }], sections: [], cancellationMails: 0, totals })))
    await act(() => queryClient.invalidateQueries())
    await screen.findByRole('link', { name: 'Clara Schumann' })
    expect(screen.queryByText(ofInvitation.text)).toBeNull()
  })

  it('takes the text away once another resend is refused for a reason of its own', async () => {
    serveRecords(server)
    server.use(http.post('*/api/invitations/40/resend', gone, { once: true }))
    renderApp('/gatherings/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Resend mail to Clara Schumann' }))
    await screen.findByText(ofInvitation.text)
    server.use(http.post('*/api/invitations/40/resend', () => refusal('gathering', 'ended')))
    await userEvent.click(screen.getByRole('button', { name: 'Resend mail to Clara Schumann' }))
    expect(await screen.findByText('This gathering has ended and can no longer change.')).toBeTruthy()
    expect(screen.queryByText(ofInvitation.text)).toBeNull()
  })
})
