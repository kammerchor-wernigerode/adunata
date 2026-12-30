// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, onTestFinished } from 'vitest'
import type { Gathering, GatheringLineUpMember, JoinCheck, LineUpMember, ListedProject, Member, OverviewRow } from '@/api/generated/model'
import { gone, refusal } from '@/testing/answers'
import { confirmQuestion, openQuestion, renderApp } from '@/testing/app'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { setupApiServer } from '@/testing/server'

const server = setupApiServer()

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, sectionId: null }
const clara: Member = { ...ada, id: 2, firstName: 'Clara', lastName: 'Schumann', sectionId: 3 }
const oratorio: ListedProject = { id: 7, name: 'Weihnachtsoratorium', description: null, firstDay: '2099-03-12', lastDay: '2099-03-14', gatheringCount: 1, past: false, activeLineUpCount: 1 }
const concert: Gathering = {
  id: 5,
  title: 'Concert',
  places: ['Wernigerode'],
  description: null,
  start: { date: '2099-03-12' },
  end: { date: '2099-03-14' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}
const rehearsal: Gathering = { ...concert, id: 6, title: 'Rehearsal', projectIds: [7], projects: [{ id: 7, name: 'Weihnachtsoratorium' }] }
const counts = { accepted: 0, tentative: 0, declined: 0, pending: 1, notified: 1 }
const totals = { accepted: 0, tentative: 0, declined: 0, pending: 1, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }
const row: OverviewRow = {
  invitationId: 40,
  firstName: 'Clara',
  lastName: 'Schumann',
  status: 'pending',
  arrival: null,
  departure: null,
  beds: null,
  bedCount: null,
  comment: null,
  changedBy: null,
  changedAt: null,
  outsideSpan: false,
  linkActive: true,
  notified: true,
  active: true,
  mail: 'failed',
}
const inProject: LineUpMember = { memberId: 2, firstName: 'Clara', lastName: 'Schumann', sectionId: 3, active: true, counts, lapsingAcceptances: 0, remindable: false, linkActive: false }
const atGathering: GatheringLineUpMember = { invitationId: 40, memberId: 2, firstName: 'Clara', lastName: 'Schumann', sectionId: 3, active: true, status: 'pending', notified: true, takenOut: false }

function serve() {
  const deleted = new Set<string>()
  const unlessDeleted = (record: string, body: object) => () => (deleted.has(record) ? gone() : HttpResponse.json(body))
  const listed = <T,>(record: string, entries: T[], isIt: (entry: T) => boolean) => () => HttpResponse.json(deleted.has(record) ? entries.filter((entry) => !isIt(entry)) : entries)
  server.use(
    http.get('*/api/legal-links', () => HttpResponse.json({})),
    http.get('*/api/session', () => HttpResponse.json(ada)),
    http.get('*/api/organizers', () => HttpResponse.json([1])),
    http.get('*/api/settings', () => HttpResponse.json({ settings: [], mailPasswordSet: true })),
    http.get('*/api/members', listed('member', [ada, clara], ({ id }) => id === clara.id)),
    http.get('*/api/sections', listed('section', [{ id: 3, name: 'Alto' }], () => true)),
    http.get('*/api/projects', () => HttpResponse.json([oratorio])),
    http.get('*/api/gatherings', () => HttpResponse.json({ upcoming: [], past: [], projects: [] })),
    http.get('*/api/projects/7', unlessDeleted('project', oratorio)),
    http.get('*/api/projects/7/line-up', unlessDeleted('project', [inProject])),
    http.get('*/api/projects/7/line-up/2', unlessDeleted('project', { ...inProject, gatherings: [] })),
    http.get('*/api/projects/7/asked', unlessDeleted('project', [])),
    http.get('*/api/projects/7/gatherings', unlessDeleted('project', { upcoming: [{ gathering: rehearsal, counts, otherProjects: [] }], pastAndCancelled: [] })),
    ...[concert, rehearsal].flatMap((gathering) => [
      http.get(`*/api/gatherings/${gathering.id}`, unlessDeleted('gathering', gathering)),
      http.get(`*/api/gatherings/${gathering.id}/counts`, unlessDeleted('gathering', pendingInvitations(1))),
      http.get(`*/api/gatherings/${gathering.id}/line-up`, unlessDeleted('gathering', [atGathering])),
      http.get(`*/api/gatherings/${gathering.id}/invitations`, unlessDeleted('gathering', [])),
      http.get(`*/api/gatherings/${gathering.id}/overview`, () =>
        deleted.has('gathering') ? gone() : HttpResponse.json({ rows: deleted.has('invitation') ? [] : [row], sections: [], cancellationMails: 0, totals }),
      ),
    ]),
  )
  return deleted
}

function mainHeading() {
  return screen.getByRole('heading', { level: 1 })
}

function textsAbout(text: string) {
  return screen.queryAllByText(text, { exact: false, selector: '[data-slot="alert"] *' })
}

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
    const deleted = serve()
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
    const deleted = serve()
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

  it.each([
    ['/members/2', '*/api/members/2', ofMember],
    ['/settings/sections/3', '*/api/sections/3', ofSection],
    ['/projects/7/edit', '*/api/projects/7', ofProject],
    ['/gatherings/5/edit', '*/api/gatherings/5', ofGathering],
  ])('names the record only once on %s when a reload follows a refused save', async (path, address, { record, text, link }) => {
    const deleted = serve()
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
    const deleted = serve()
    server.use(
      http.delete(address, () => {
        deleted.add(record)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { router, queryClient } = renderApp(path)
    await openQuestion(action)
    let named = false
    const observer = new MutationObserver(() => (named ||= textsAbout(text).length > 0))
    observer.observe(document.body, { childList: true, subtree: true })
    onTestFinished(() => observer.disconnect())
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: action }))
    void queryClient.invalidateQueries()
    await screen.findByText(notice)
    expect(router.state.location.pathname).toBe(list)
    expect(named).toBe(false)
  })
})

describe('action on a record that no longer exists', () => {
  it.each([
    ['/projects/7/line-up', '*/api/projects/7/line-up', ofProject.text],
    ['/gatherings/6/line-up', '*/api/gatherings/6/line-up', ofGathering.text],
  ])('keeps every tick on %s and names the record in the bar', async (path, address, text) => {
    serve()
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
    serve()
    server.use(handler)
    const { router } = renderApp(path)
    const question = await confirmQuestion(action)
    const alert = await within(question).findByText(text, { exact: false })
    expect(within(alert).getByRole('link', { name: 'To the gatherings' }).getAttribute('href')).toBe('/gatherings')
    expect(screen.getByRole('alertdialog')).toBe(question)
    expect(router.state.location.pathname).toBe(path)
  })
})

describe('"Cancel" after the record is known to be gone', () => {
  it('shows the page for a missing record after a refused save', async () => {
    const deleted = serve()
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
    const deleted = serve()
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
    const deleted = serve()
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

describe('resend to a member who no longer stands at the gathering', () => {
  it('names it above the list without a link and leads to the line with the count', async () => {
    const deleted = serve()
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
    const deleted = serve()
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

  it('takes the text away once another resend is refused for a reason of its own', async () => {
    serve()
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
