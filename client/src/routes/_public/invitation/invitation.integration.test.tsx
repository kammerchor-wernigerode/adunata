// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { QueryClient } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { getLegalLinksMockHandler } from '@/api/generated/api.msw'
import { projectQueryKey } from '@/participation/useProjectPage'
import type { InvitationPage, ProjectPage, ProjectPageGathering, ResponseValues } from '@/api/generated/model'
import { invitationQueryKey } from './-personalLink'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { failedText, failure, gone, notAcceptedInForm, withoutReason } from '@/testing/answers'
import { focusedHeading, loadingRegion, pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { renderInBrowser } from '@/testing/browserHistory'
import { emulateCoarsePointer } from '@/testing/fields'
import { heldRequest } from '@/testing/heldRequest'
import { lastStateWarnings, retryIn, warningAbovePage } from '@/testing/lastState'
import { plain } from '@/testing/plain'
import { setupApiServer } from '@/testing/server'
import { isLocked, showSignsAtOnce, spinningControls } from '@/testing/signs'
import { stopClock } from '@/testing/stoppedClock'

const server = setupApiServer()
const secret = 'f'.repeat(64)
const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

afterEach(() => window.history.replaceState(null, '', '/'))

const page: InvitationPage = {
  firstName: 'Clara',
  gathering: {
    title: 'Rehearsal weekend',
    places: ['Drübeck Abbey'],
    placesProbable: false,
    daysProbable: false,
    description: 'We rehearse the April programme.',
    start: { date: '2027-03-12' },
    end: { date: '2027-03-14' },
    projectNames: [],
  },
  state: 'open',
  response: null,
  attendees: { coming: [{ name: 'Anna Becker', status: 'accepted' }, { name: 'Felix Richter', status: 'tentative' }], declined: 2, pending: 5 },
  calendar: false,
  instanceTimeZone: 'Europe/Berlin',
}

function movedProject(response: ProjectPageGathering['response']): ProjectPage {
  return {
    name: 'Weihnachtsoratorium',
    description: null,
    firstName: 'Clara',
    inLineUp: false,
    movedGathering: 'Rehearsal weekend',
    instanceTimeZone: 'Europe/Berlin',
    gatherings: [
      {
        id: 1,
        title: 'Rehearsal weekend',
        places: ['Drübeck Abbey'],
        placesProbable: false,
        daysProbable: false,
        start: { date: '2027-03-12' },
        end: { date: '2027-03-14' },
        lastDayToAnswer: null,
        state: 'open',
        otherProjects: [],
        response,
        attendees: null,
        calendar: false,
      },
    ],
  }
}

function openLink(answer: (request: Request) => Response, contactMail?: string, project: (info: { request: Request }) => Response = () => new HttpResponse(null, { status: 404 })) {
  const requests: Request[] = []
  server.use(
    getLegalLinksMockHandler({ privacyUrl: 'https://choir.example.org/privacy', contactMail }),
    http.get('*/api/session', () => new HttpResponse(null, { status: 401 })),
    http.get('*/api/project', project),
    http.get('*/api/invitation', ({ request }) => {
      requests.push(request)
      return answer(request)
    }),
  )
  window.history.replaceState(null, '', `/invitation#${secret}`)
  return { requests, ...renderApp('/invitation') }
}

/** Lets a save that waits at `gate` answer, and returns once the page has handled its result. The page awaits the invalidation of the query of its link before it hands the result to the form, so waiting for that invalidation and the work queued after it covers the whole save. */
async function releaseSave(queryClient: QueryClient, gate: { open?: () => void }) {
  const invalidation = vi.spyOn(queryClient, 'invalidateQueries')
  await waitFor(() => expect(gate.open).toBeDefined())
  await act(async () => gate.open?.())
  await waitFor(() => expect(invalidation).toHaveBeenCalled())
  await act(async () => {
    await invalidation.mock.results[0]?.value
  })
  await act(async () => undefined)
}

/** Opens another personal link in the same tab, which changes only the fragment. */
function openFragment(target: string) {
  return act(async () => {
    window.location.hash = target
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

function skeleton() {
  return document.querySelector('main [data-slot="skeleton-frame"]')
}

function mainText() {
  return screen.getByRole('main').textContent
}

function openHeldLink(contactMail?: string) {
  const clock = stopClock()
  const invitation = heldRequest('*/api/invitation')
  const project = heldRequest('*/api/project')
  server.use(
    getLegalLinksMockHandler({ contactMail }),
    http.get('*/api/session', () => new HttpResponse(null, { status: 401 })),
    invitation.handler,
    project.handler,
  )
  return { clock, invitation, project, ...renderInBrowser(`/invitation#${secret}`) }
}

function openFragmentInBrowser(target: string) {
  return act(async () => {
    const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }))
    window.location.hash = target
    await changed
  })
}

function projectTitle() {
  return screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
}

function movedAnswer() {
  return HttpResponse.json(movedProject(null))
}

function holdProjectCode(router: ReturnType<typeof renderApp>['router']) {
  const component: unknown = router.routesById['/_public/project/'].options.component
  if (typeof component !== 'function') throw new Error('The page of the project has no component')
  let release: (() => void) | undefined
  const code = new Promise<void>((resolve) => (release = resolve))
  const preload = vi.fn<() => Promise<void>>(() => code)
  Object.assign(component, { preload })
  onTestFinished(() => void Reflect.deleteProperty(component, 'preload'))
  return { asked: () => waitFor(() => expect(preload).toHaveBeenCalled()), arrive: () => act(async () => release?.()) }
}

function recordMain() {
  const seen: string[] = []
  const note = () => {
    const content = document.querySelector('main')?.childElementCount ? 'content' : 'empty'
    const now = skeleton() ? 'skeleton' : content
    if (seen.at(-1) !== now) seen.push(now)
  }
  const observer = new MutationObserver(note)
  observer.observe(document.body, { childList: true, subtree: true })
  onTestFinished(() => observer.disconnect())
  return seen
}

function recordAnnouncements() {
  const said: string[] = []
  const observer = new MutationObserver(() => {
    const now = document.querySelector('[data-slot="loading-status"]')?.textContent ?? ''
    if (now !== (said.at(-1) ?? '')) said.push(now)
  })
  observer.observe(document.body, { childList: true, characterData: true, subtree: true })
  onTestFinished(() => observer.disconnect())
  return said
}

function paul() {
  return HttpResponse.json({ ...page, firstName: 'Paul' })
}

function formAlert() {
  return within(screen.getByRole('form')).getByRole('alert')
}

async function accept() {
  await userEvent.click(await screen.findByRole('radio', { name: 'Yes' }))
}

function gatheringOf(firstDay: string, lastDay: string): InvitationPage {
  return { ...page, gathering: { ...page.gathering, start: { date: firstDay }, end: { date: lastDay } } }
}

describe('response page', () => {
  it('sends the secret only in the Authorization header', async () => {
    const logged = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method))
    onTestFinished(() => logged.forEach((spy) => spy.mockRestore()))
    const addresses: string[] = []
    const record = ({ request }: { request: Request }) => void addresses.push(request.url)
    server.events.on('request:start', record)
    onTestFinished(() => server.events.removeListener('request:start', record))
    const clock = stopClock()
    const { requests, container } = openLink(() => HttpResponse.json(page))
    const invitation = heldRequest('*/api/invitation')
    server.use(http.get('*/api/invitation', ({ request }) => void requests.push(request)), invitation.handler)
    await invitation.asked()
    await clock.pass(1000)
    expect(skeleton()).toBeTruthy()
    invitation.answer(HttpResponse.json(page))
    await clock.pass(500)
    const heading = await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    expect(addresses.filter((address) => address.includes(secret))).toEqual([])
    const stored = [localStorage, sessionStorage].flatMap((storage) => Object.entries<string>(storage).flat())
    const messages = logged.flatMap((spy) => spy.mock.calls).map((values: unknown[]) => values.map(String).join(' '))
    expect([...stored, ...messages].filter((text) => text.includes(secret))).toEqual([])
    const first = heading.closest('section')!
    expect(first.textContent).toMatch(/^Drübeck Abbey, March 2027Rehearsal weekend.*We rehearse the April programme\.$/)
    expect(within(first).getByRole('img', { name: /March/ })).toBeTruthy()
    expect(document.title).toBe('Rehearsal weekend · Adunata')
    expect(requests).toHaveLength(1)
    expect(requests[0]!.url).not.toContain(secret)
    expect(requests[0]!.headers.get('authorization')).toBe(`Bearer ${secret}`)
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(3)
    expect(screen.getByRole('link', { name: 'Privacy notice' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('says that a link is not valid and names nothing else', async () => {
    const { container } = openLink(() => new HttpResponse(null, { status: 404 }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })
    expect(within(heading.closest('section')!).getByText(/^You did nothing wrong\./)).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText(/Rehearsal/)).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('names the contact address on the page of a link the server does not know', async () => {
    const { container } = openLink(() => new HttpResponse(null, { status: 404 }), 'orga@example.org')
    const link = await screen.findByRole('link', { name: 'orga@example.org' })
    expect(link.getAttribute('href')).toBe('mailto:orga@example.org')
    expect(link.closest('p')!.textContent).toBe('You can also write to orga@example.org.')
    expect(await violations(container)).toEqual([])
  })

  it('opens the page of the project for the old link of a gathering that joined it and keeps the response', async () => {
    const projectRequests: Request[] = []
    const { router } = openLink(
      () => new HttpResponse(null, { status: 404 }),
      undefined,
      ({ request }) => {
        projectRequests.push(request)
        return HttpResponse.json(movedProject({ status: 'declined', arrival: null, departure: null, beds: null, bedCount: null, car: null, freeSeats: null, comment: null }))
      },
    )
    expect(await screen.findByText('Rehearsal weekend now belongs to Weihnachtsoratorium.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/project')
    expect(router.state.location.hash).toBe(secret)
    expect(router.history.length).toBe(1)
    expect(projectRequests[0]!.url).not.toContain(secret)
    expect(projectRequests[0]!.headers.get('authorization')).toBe(`Bearer ${secret}`)
    expect(screen.getByText('Your response: No')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'This link is not valid' })).toBeNull()
  })

  it('opens the page of the project with the choice for the old link of a member who never answered', async () => {
    openLink(
      () => new HttpResponse(null, { status: 404 }),
      undefined,
      () => HttpResponse.json(movedProject(null)),
    )
    await screen.findByText('Rehearsal weekend now belongs to Weihnachtsoratorium.')
    for (const name of ['Yes', 'Maybe', 'No']) expect(screen.getByRole('radio', { name })).toBeTruthy()
  })

  it('stays on an invalid link that no project knows either', async () => {
    const { router } = openLink(() => new HttpResponse(null, { status: 404 }))
    await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })
    expect(router.state.location.pathname).toBe('/invitation')
  })

  it('says the page is not loading when the project behind an unknown link fails to load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    openLink(
      () => new HttpResponse(null, { status: 404 }),
      undefined,
      () => new HttpResponse(null, { status: 500 }),
    )
    await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })
    expect(screen.queryByRole('heading', { name: 'This link is not valid' })).toBeNull()
  })

  it('stays on an invalid link when a later request for the project behind it fails', async () => {
    let projectRequests = 0
    const { queryClient } = openLink(
      () => new HttpResponse(null, { status: 404 }),
      undefined,
      () => new HttpResponse(null, { status: ++projectRequests === 1 ? 404 : 500 }),
    )
    await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })
    await act(() => queryClient.refetchQueries({ queryKey: projectQueryKey(secret) }))
    await waitFor(() => expect(queryClient.getQueryState(projectQueryKey(secret))?.status).toBe('error'))
    expect(projectRequests).toBe(2)
    expect(screen.getByRole('heading', { level: 1, name: 'This link is not valid' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'The page is not loading right now' })).toBeNull()
  })

  it('names the contact address on the page of a link without a secret', async () => {
    server.use(getLegalLinksMockHandler({ contactMail: 'orga@example.org' }), http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
    renderApp('/invitation')
    const link = await screen.findByRole('link', { name: 'orga@example.org' })
    expect(link.getAttribute('href')).toBe('mailto:orga@example.org')
  })

  it('names no contact address on an invalid link without one', async () => {
    openLink(() => new HttpResponse(null, { status: 404 }))
    await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })
    expect(screen.queryByText(/write to/)).toBeNull()
  })

  it('names no contact address on a valid link', async () => {
    openLink(() => HttpResponse.json(page), 'orga@example.org')
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    expect(screen.queryByText(/orga@example\.org/)).toBeNull()
  })

  it.each(['open', 'cancelled'] as const)('says that the place follows when the gathering is %s', async (state) => {
    openLink(() => HttpResponse.json({ ...page, state, gathering: { ...page.gathering, places: [] } }))
    expect(await screen.findByText('Place to follow, March 2027')).toBeTruthy()
    expect(deutsch('place-to-follow')).toBe('Ort folgt')
  })

  it('shows a cancelled gathering without a form', async () => {
    openLink(() => HttpResponse.json({ ...page, state: 'cancelled', attendees: null, response: { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, car: 'none', freeSeats: null, comment: null } }))
    const heading = await screen.findByRole('heading', { level: 2, name: 'This gathering is cancelled' })
    const section = heading.closest('section')!
    expect([...section.querySelectorAll('p')].map((paragraph) => paragraph.textContent)).toEqual(['You need to do nothing more.'])
    expect(screen.queryByRole('form')).toBeNull()
    await waitFor(() => expect(document.title).toBe('Cancelled: Rehearsal weekend · Adunata'))
  })

  it('shows a member taken out with nothing more to do', async () => {
    const { container } = openLink(() => HttpResponse.json({ ...page, state: 'takenOut', attendees: null, response: null, calendar: false }))
    const heading = await screen.findByRole('heading', { level: 2, name: 'Nothing more to do for this gathering' })
    const section = heading.closest('section')!
    expect([...section.querySelectorAll('p')].map((paragraph) => paragraph.textContent)).toEqual(['If you have questions, speak with the people who plan the gathering.'])
    expect(screen.getByRole('heading', { level: 1, name: 'Rehearsal weekend' }).closest('section')!.textContent).toMatch(/^Drübeck Abbey, March 2027Rehearsal weekend/)
    expect(screen.queryByRole('form')).toBeNull()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByText(/Your response/)).toBeNull()
    expect(screen.queryByText('Anna Becker')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Add to calendar' })).toBeNull()
    await waitFor(() => expect(document.title).toBe('Rehearsal weekend · Adunata'))
    expect(await violations(container)).toEqual([])
    expect(deutsch('invitation-closed-taken-out-title')).toBe('Für dieses Treffen ist nichts mehr zu tun')
    expect(deutsch('invitation-closed-taken-out')).toBe('Hast du Fragen, sprich mit den Leuten, die das Treffen planen.')
  })

  it('offers no calendar file when the page says so', async () => {
    openLink(() => HttpResponse.json(page))
    expect(await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Add to calendar' })).toBeNull()
  })

  it('saves the calendar file with the secret in the Authorization header', async () => {
    const downloads: Request[] = []
    server.use(
      http.get('*/api/invitation/calendar', ({ request }) => {
        downloads.push(request)
        return new HttpResponse('BEGIN:VCALENDAR\r\n', { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } })
      }),
    )
    const saved: string[] = []
    const createObjectURL = vi.fn<() => string>(() => 'blob:calendar')
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn<() => void>() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      saved.push(this.download)
    })
    const { container } = openLink(() => HttpResponse.json({ ...page, state: 'cancelled', calendar: true }))
    const button = await screen.findByRole('button', { name: 'Add to calendar' })
    expect(button.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(button.getAttribute('aria-describedby')!)?.textContent).toBe(
      'Your calendar does not follow later changes on its own. A new download replaces the entry.',
    )
    await userEvent.click(button)
    expect(screen.getByText('Your calendar does not follow later changes on its own. A new download replaces the entry.')).toBeTruthy()
    await waitFor(() => expect(saved).toEqual(['gathering.ics']))
    expect(downloads).toHaveLength(1)
    expect(downloads[0]!.url).not.toContain(secret)
    expect(downloads[0]!.headers.get('authorization')).toBe(`Bearer ${secret}`)
    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(await violations(container)).toEqual([])
    click.mockRestore()
  })

  it('names the identifier when the calendar file fails inside Adunata', async () => {
    server.use(http.get('*/api/invitation/calendar', failure))
    openLink(() => HttpResponse.json({ ...page, calendar: true }))
    await userEvent.click(await screen.findByRole('button', { name: 'Add to calendar' }))
    expect(await screen.findByText(failedText)).toBeTruthy()
  })

  it('says when the calendar file could not be loaded', async () => {
    server.use(http.get('*/api/invitation/calendar', () => new HttpResponse(null, { status: 404 })))
    openLink(() => HttpResponse.json({ ...page, calendar: true }))
    await userEvent.click(await screen.findByRole('button', { name: 'Add to calendar' }))
    const message = await screen.findByText('The calendar file could not be loaded. Reload the page and try again.')
    expect(message.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
    expect(message.closest('[role="alert"]')).toBeTruthy()
  })

  it('states who sees name and status and names the comment as optional without a hint', async () => {
    openLink(() => HttpResponse.json(page))
    expect(await screen.findByText('Other invited members see your name and whether you come.')).toBeTruthy()
    await accept()
    const comment = screen.getByLabelText('Comment (optional)')
    expect(comment.getAttribute('aria-describedby')).toBeNull()
    expect(screen.queryByText(/Only organizers/)).toBeNull()
  })

  it('asks only for the status until one is chosen', async () => {
    openLink(() => HttpResponse.json(page))
    const yes = await screen.findByRole('radio', { name: 'Yes' })
    expect(screen.getAllByRole('radio').filter((radio) => radio.getAttribute('aria-checked') === 'true')).toEqual([])
    expect(screen.queryByText('When are you there?')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Save response' })).toBeNull()
    await userEvent.click(screen.getByRole('radio', { name: 'No' }))
    expect(screen.getByLabelText('Comment (optional)')).toBeTruthy()
    expect(screen.queryByText('Overnight stay')).toBeNull()
    await userEvent.click(yes)
    expect(screen.getByText('When are you there?')).toBeTruthy()
    expect(screen.getByText('Overnight stay')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Save response' })).toBeTruthy()
  })

  it('puts the sentence on changes right above the save button', async () => {
    openLink(() => HttpResponse.json({ ...page, gathering: { ...page.gathering, lastDayToAnswer: '2027-03-06' } }))
    await accept()
    const save = screen.getByRole('button', { name: 'Save response' })
    expect(save.previousElementSibling?.textContent).toBe('You can change your response until the end of Mar 6, 2027.')
  })

  it('takes the day before the first day as the last day to change without a deadline', async () => {
    openLink(() => HttpResponse.json(page))
    await accept()
    expect(screen.getByText('You can change your response until the end of Mar 11, 2027.')).toBeTruthy()
  })

  it('lists who comes under "Coming" and "Maybe" with a list each', async () => {
    const { container } = openLink(() => HttpResponse.json(page))
    const attendees = (await screen.findByRole('heading', { level: 2, name: 'Who is coming' })).closest('section')!
    const coming = within(attendees).getByRole('heading', { level: 3, name: 'Coming (1)' })
    const maybe = within(attendees).getByRole('heading', { level: 3, name: 'Maybe (1)' })
    expect(within(coming.nextElementSibling as HTMLElement).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Anna Becker'])
    expect(within(maybe.nextElementSibling as HTMLElement).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Felix Richter'])
    expect(within(attendees).getByText('Declined: 2. No response yet: 5.')).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('leaves out a heading without names and shortens a long list', async () => {
    const coming = Array.from({ length: 14 }, (_, index) => ({ name: `Member ${index + 1}`, status: 'accepted' as const }))
    openLink(() => HttpResponse.json({ ...page, attendees: { coming, declined: 0, pending: 0 } }))
    const heading = await screen.findByRole('heading', { level: 3, name: 'Coming (14)' })
    expect(screen.queryByRole('heading', { level: 3, name: /^Maybe/ })).toBeNull()
    const list = heading.nextElementSibling as HTMLElement
    await userEvent.click(within(list).getByRole('button', { name: 'and 3 more' }))
    expect(within(list).getAllByRole('listitem')).toHaveLength(14)
  })

  it('offers the status as a choice group named by its question that the arrow keys move', async () => {
    openLink(() => HttpResponse.json(page))
    const group = (await screen.findAllByRole('radiogroup'))[0]!
    const question = document.getElementById(group.getAttribute('aria-labelledby')!)!.textContent
    expect(screen.getByRole('radiogroup', { name: question })).toBe(group)
    const [first, second] = within(group).getAllByRole('radio')
    await userEvent.click(first!)
    await userEvent.keyboard('{ArrowRight>}')
    await waitFor(() => expect(document.activeElement).toBe(second))
    await userEvent.keyboard('{/ArrowRight}')
    expect(second!.getAttribute('aria-checked')).toBe('true')
  })

  it('saves a response and states its values', async () => {
    let sent: unknown = null
    let current: InvitationPage = page
    openLink(() => HttpResponse.json(current))
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        sent = await request.json()
        const stored: ResponseValues = { status: 'accepted', arrival: '2027-03-12T18:00', departure: '2027-03-14T15:00', beds: 'offer', bedCount: 2, car: 'drive', freeSeats: 3, comment: null }
        current = { ...page, response: stored }
        return HttpResponse.json(stored)
      }),
    )
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'I offer beds' }))
    await userEvent.type(screen.getByLabelText('How many beds?'), '2')
    await userEvent.click(screen.getByRole('radio', { name: 'Yes, by car' }))
    await userEvent.type(screen.getByLabelText('How many seats are free, not counting you?'), '3')
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    const heading = await screen.findByRole('heading', { level: 2, name: 'Response saved' })
    await waitFor(() => expect(document.activeElement).toBe(heading))
    expect(heading.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
    const values = [...heading.closest('section')!.querySelectorAll('dt, dd')].map((cell) => cell.textContent)
    expect(values).toEqual(['Response', 'Yes', 'Period', 'Fri 18:00 to Sun 15:00', 'Overnight stay', 'I offer 2 beds', 'Car', 'Yes, 3 seats free'])
    expect(screen.getByText('You can change your response until the end of Mar 11, 2027.')).toBeTruthy()
    expect(screen.queryByRole('form')).toBeNull()
    expect(sent).toEqual({ status: 'accepted', arrival: '2027-03-12T18:00', departure: '2027-03-14T15:00', beds: 'offer', bedCount: 2, car: 'drive', freeSeats: 3, comment: null })
  })

  it('states the saved response when the page fails to load again after the save', async () => {
    let stored = false
    openLink(() => (stored ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(page)))
    server.use(
      http.put('*/api/invitation/response', () => {
        stored = true
        return HttpResponse.json({ status: 'declined', arrival: null, departure: null, beds: null, bedCount: null, car: null, freeSeats: null, comment: null } satisfies ResponseValues)
      }),
    )
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Response saved' })).toBeTruthy()
    expect(screen.queryByRole('form')).toBeNull()
    const warning = await warningAbovePage()
    expect(warning.closest('section')).toBeNull()
  })

  it('shows times of the instance whatever time zone the browser uses', async () => {
    openLink(() =>
      HttpResponse.json({ ...page, response: { status: 'accepted', arrival: '2027-03-12T18:00', departure: null, beds: 'none', bedCount: null, comment: null } }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Change response' }))
    const time = await screen.findByLabelText<HTMLInputElement>('Time of arrival')
    expect(time.value).toBe('18:00')
    expect(screen.getByRole('button', { name: /Fri, March 12/ })).toBeTruthy()
  })

  it('operates the calendar by keyboard and offers only the days of the gathering', async () => {
    const { container } = openLink(() => HttpResponse.json(page))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    const trigger = screen.getByRole('button', { name: /^Day of arrival Fri, March 12/ })
    trigger.focus()
    await userEvent.keyboard('{Enter}')
    const grid = await screen.findByRole('grid', { name: 'Day of arrival' })
    expect(screen.getByRole('navigation', { name: 'Months for arrival' })).toBeTruthy()
    const enabled = within(grid)
      .getAllByRole('button')
      .filter((day) => !day.hasAttribute('disabled'))
      .map((day) => day.getAttribute('aria-label'))
    expect(enabled).toEqual(['Friday, March 12th, 2027, selected', 'Saturday, March 13th, 2027', 'Sunday, March 14th, 2027'])
    within(grid).getByRole('button', { name: 'Friday, March 12th, 2027, selected' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Saturday, March 13th, 2027')
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('button', { name: /Sat, March 13/ })).toBeTruthy())
    expect(await violations(container)).toEqual([])
  })

  it('explains a refusal because the gathering has begun', async () => {
    openLink(() => HttpResponse.json(page))
    server.use(
      http.put('*/api/invitation/response', () =>
        HttpResponse.json({ errors: [{ field: 'gathering', code: 'begun' }] }, { status: 422 }),
      ),
    )
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(formAlert().textContent).toContain('The gathering has begun'))
    expect(screen.getByRole('button', { name: 'Save response' }).hasAttribute('disabled')).toBe(false)
  })

  it('names the last day to answer while the link is open', async () => {
    openLink(() => HttpResponse.json({ ...page, gathering: { ...page.gathering, lastDayToAnswer: '2027-03-06' } }))
    expect(await screen.findByText('Please answer by the end of Mar 6, 2027.')).toBeTruthy()
  })

  it('names no last day to answer without a deadline', async () => {
    openLink(() => HttpResponse.json(page))
    await screen.findByRole('form')
    expect(screen.queryByText(/Please answer by/)).toBeNull()
  })

  it('offers only a decline with a comment after the deadline', async () => {
    let sent: unknown = null
    const declined: ResponseValues = { status: 'declined', arrival: null, departure: null, beds: null, bedCount: null, car: null, freeSeats: null, comment: 'Krank' }
    let response: ResponseValues = { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, comment: null }
    const { container } = openLink(() =>
      HttpResponse.json({ ...page, state: 'deadlinePassed', gathering: { ...page.gathering, lastDayToAnswer: '2027-03-06' }, response }),
    )
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        sent = await request.json()
        response = declined
        return HttpResponse.json(declined)
      }),
    )
    expect(await screen.findByRole('heading', { level: 2, name: 'The deadline has passed' })).toBeTruthy()
    expect(screen.getByText('Responses were possible until the end of Mar 6, 2027.')).toBeTruthy()
    expect(screen.getByText('Your response remains: Yes')).toBeTruthy()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    const decline = screen.getByRole('button', { name: 'I decline' })
    expect(decline.getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Save decline' })).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Who is coming' })).toBeTruthy()
    await userEvent.click(decline)
    expect(decline.getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByText('I offer beds')).toBeNull()
    await userEvent.type(screen.getByLabelText('Comment (optional)'), 'Krank')
    await userEvent.click(screen.getByRole('button', { name: 'Save decline' }))
    await screen.findByRole('heading', { level: 2, name: 'Response saved' })
    expect(screen.queryByRole('button', { name: 'Change response' })).toBeNull()
    expect(sent).toEqual({ status: 'declined', arrival: null, departure: null, beds: null, bedCount: null, car: null, freeSeats: null, comment: 'Krank' })
    expect(await violations(container)).toEqual([])
  })

  it('marks the comment when the server refuses it as invalid', async () => {
    openLink(() => HttpResponse.json(page))
    server.use(http.put('*/api/invitation/response', () => HttpResponse.json({ errors: [{ field: 'comment', code: 'invalid' }] }, { status: 422 })))
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.type(screen.getByLabelText('Comment (optional)'), 'Urlaub')
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    const comment = screen.getByLabelText('Comment (optional)')
    await waitFor(() => expect(comment.getAttribute('aria-invalid')).toBe('true'))
    expect(document.getElementById(comment.getAttribute('aria-describedby') ?? '')?.textContent).toBe('This value is not valid.')
    expect(deutsch('error-invalid')).toBe('Dieser Wert ist ungültig.')
  })

  it('keeps the message about the time when the server refuses the arrival', async () => {
    openLink(() => HttpResponse.json(page))
    server.use(http.put('*/api/invitation/response', () => HttpResponse.json({ errors: [{ field: 'arrival', code: 'invalid' }] }, { status: 422 })))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
    await userEvent.click(screen.getByRole('radio', { name: 'No car' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText('Choose a time within the days of the gathering in steps of 30 minutes.')).toBeTruthy()
  })

  it('frees the save button when saving fails unexpectedly', async () => {
    openLink(() => HttpResponse.json(page))
    server.use(http.put('*/api/invitation/response', () => new HttpResponse('not json', { status: 422 })))
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(formAlert().textContent).toBe('The server did not answer. Try again in a moment.'))
    expect(screen.getByRole('button', { name: 'Save response' }).hasAttribute('disabled')).toBe(false)
  })

  it('returns the focus to "Save response" after a failed save', async () => {
    openLink(() => HttpResponse.json(page))
    server.use(http.put('*/api/invitation/response', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save response' })
    await pressWithFocusOnBody(save)
    await waitFor(() => expect(formAlert().textContent).toBe('The server did not answer. Try again in a moment.'))
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('returns the focus to "Save decline" after a failed save', async () => {
    const response: ResponseValues = { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, comment: null }
    openLink(() => HttpResponse.json({ ...page, state: 'deadlinePassed', gathering: { ...page.gathering, lastDayToAnswer: '2027-03-06' }, response }))
    server.use(http.put('*/api/invitation/response', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(await screen.findByRole('button', { name: 'I decline' }))
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save decline' })
    await pressWithFocusOnBody(save)
    await waitFor(() => expect(formAlert().textContent).toBe('The server did not answer. Try again in a moment.'))
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('rejects a bed count that is no whole number from 1 to 20', async () => {
    openLink(() => HttpResponse.json(page))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: 'I need a bed' }))
    await userEvent.type(screen.getByLabelText('How many beds?'), '2.5')
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    const count = screen.getByLabelText('How many beds?')
    expect(count).toHaveProperty('ariaRequired', 'true')
    expect(count.getAttribute('aria-invalid')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(count))
  })

  it('asks about the car without a hint for organizers', async () => {
    const { container } = openLink(() => HttpResponse.json(page))
    await accept()
    const group = screen.getByRole('radiogroup', { name: 'Do you come by car?' })
    expect(group.getAttribute('aria-describedby')).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('opens a response without a statement about a car with the question unanswered', async () => {
    let sent = false
    openLink(() =>
      HttpResponse.json({ ...page, response: { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, comment: null } }),
    )
    server.use(
      http.put('*/api/invitation/response', () => {
        sent = true
        return new HttpResponse(null, { status: 500 })
      }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Change response' }))
    const yes = await screen.findByRole('radio', { name: 'Yes, by car' })
    expect(yes.getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('radio', { name: 'No car' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('radio', { name: 'Looking for a ride' }).getAttribute('aria-checked')).toBe('false')
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText('Choose whether you come by car.')).toBeTruthy()
    expect(sent).toBe(false)
  })

  it('marks the car question when the server requires an answer', async () => {
    openLink(() => HttpResponse.json(page))
    server.use(
      http.put('*/api/invitation/response', () =>
        HttpResponse.json({ errors: [{ field: 'freeSeats', code: 'invalid' }] }, { status: 422 }),
      ),
    )
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Yes, by car' }))
    await userEvent.type(screen.getByLabelText('How many seats are free, not counting you?'), '8')
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText('State the free seats, from 0 to 8.')).toBeTruthy()
    const seats = screen.getByLabelText('How many seats are free, not counting you?')
    expect(seats.getAttribute('aria-invalid')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(seats))
  })

  it('rejects free seats outside 0 to 8 in the form', async () => {
    openLink(() => HttpResponse.json(page))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: 'Yes, by car' }))
    await userEvent.type(screen.getByLabelText('How many seats are free, not counting you?'), '9')
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    const seats = screen.getByLabelText('How many seats are free, not counting you?')
    expect(seats).toHaveProperty('ariaRequired', 'true')
    expect(seats.getAttribute('aria-invalid')).toBe('true')
  })

  it('names the car in the read-only view after the gathering has begun', async () => {
    openLink(() =>
      HttpResponse.json({
        ...page,
        state: 'begun',
        response: { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, car: 'drive', freeSeats: 2, comment: null },
      }),
    )
    expect(await screen.findByRole('heading', { level: 2, name: 'The gathering has begun' })).toBeTruthy()
    expect(screen.getByText(/^Your response can no longer change here\./)).toBeTruthy()
    expect(screen.getByText('Your response: Yes, by car, 2 seats free')).toBeTruthy()
  })

  it('offers three answers to the car question and saves a search for a ride', async () => {
    let sent: unknown = null
    let current: InvitationPage = page
    openLink(() => HttpResponse.json(current))
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const stored = (await request.json()) as ResponseValues
        sent = stored
        current = { ...page, response: stored }
        return HttpResponse.json(stored)
      }),
    )
    await accept()
    const group = screen.getByRole('radiogroup', { name: 'Do you come by car?' })
    expect(within(group).getAllByRole('radio').map((radio) => radio.getAttribute('aria-label') ?? radio.textContent)).toEqual(['Yes, by car', 'No car', 'Looking for a ride'])
    await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Looking for a ride' }))
    expect(screen.queryByLabelText('How many seats are free, not counting you?')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    const heading = await screen.findByRole('heading', { level: 2, name: 'Response saved' })
    const values = [...heading.closest('section')!.querySelectorAll('dt, dd')].map((cell) => cell.textContent)
    expect(values.slice(-2)).toEqual(['Car', 'Looking for a ride'])
    expect(sent).toMatchObject({ status: 'accepted', car: 'ride', freeSeats: null })
  })

  it('names the search for a ride in the read-only view after the last day', async () => {
    openLink(() =>
      HttpResponse.json({
        ...page,
        state: 'ended',
        attendees: null,
        response: { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, car: 'ride', freeSeats: null, comment: null },
      }),
    )
    expect(await screen.findByRole('heading', { level: 2, name: 'The gathering is over' })).toBeTruthy()
    expect(screen.getByText('Your response: Yes, looking for a ride')).toBeTruthy()
  })
})

function inProjects(projectNames: string[], changes: Partial<InvitationPage> = {}): InvitationPage {
  return { ...page, ...changes, gathering: { ...page.gathering, projectNames } }
}

function partOf(): Promise<HTMLElement> {
  return screen.findByText(/^Part of /)
}

describe('projects on the response page', () => {
  const longNames = ['A'.repeat(100), 'B'.repeat(100)]

  it('names the project below the day strip and before the description, without a link', async () => {
    const { container, switchTo } = openLink(() => HttpResponse.json(inProjects(['Weihnachtsoratorium 2027'])))
    const line = await partOf()
    expect(line.textContent).toBe('Part of Weihnachtsoratorium 2027')
    expect(line.className).toContain('text-sm')
    expect(line.className).toContain('text-muted-foreground')
    expect(line.className).toContain('wrap-anywhere')
    const strip = screen.getByRole('img', { name: /March 12/ })
    expect(strip.parentElement!.nextElementSibling).toBe(line)
    expect(line.nextElementSibling?.textContent).toBe('We rehearse the April programme.')
    expect(within(line).queryByRole('link')).toBeNull()
    expect(container.querySelector('a[href^="/projects"]')).toBeNull()
    expect(await violations(container)).toEqual([])
    switchTo('de')
    expect(line.textContent).toBe('Teil des Projekts Weihnachtsoratorium 2027')
  })

  it('names two projects with long names in full', async () => {
    const { switchTo } = openLink(() => HttpResponse.json(inProjects(longNames)))
    const line = await partOf()
    expect(line.textContent).toBe(`Part of ${longNames[0]} and ${longNames[1]}`)
    switchTo('de')
    expect(line.textContent).toBe(`Teil der Projekte ${longNames[0]} und ${longNames[1]}`)
  })

  it.each([
    ['cancelled', { state: 'cancelled' as const, attendees: null }],
    ['begun', { state: 'begun' as const }],
    ['ended', { state: 'ended' as const, attendees: null }],
  ])('keeps the line on a %s gathering', async (_, changes) => {
    const { container } = openLink(() => HttpResponse.json(inProjects(['Passion 2028'], changes)))
    expect((await partOf()).textContent).toBe('Part of Passion 2028')
    expect(container.querySelector('a[href^="/projects"]')).toBeNull()
  })

  it('shows no line without a project', async () => {
    openLink(() => HttpResponse.json(page))
    const strip = await screen.findByRole('img', { name: /March 12/ })
    expect(strip.parentElement!.nextElementSibling?.textContent).toBe('We rehearse the April programme.')
    expect(screen.queryByText(/Part of/)).toBeNull()
  })
})

describe('period on the response page', () => {
  it.each([
    ['2027-07-03', '2027-07-03', 'Saturday'],
    ['2027-03-12', '2027-03-14', 'Friday to Sunday'],
    ['2027-07-05', '2027-07-11', 'Monday to Sunday'],
    ['2027-07-05', '2027-07-18', '5 to July 18'],
  ])('names the days of a gathering from %s to %s on "the whole time"', async (firstDay, lastDay, span) => {
    openLink(() => HttpResponse.json(gatheringOf(firstDay, lastDay)))
    await accept()
    const whole = screen.getByRole('radio', { name: new RegExp(`^The whole time`) })
    expect(whole.getAttribute('aria-checked')).toBe('true')
    expect(whole.textContent).toBe(`The whole time${span}`)
    expect(screen.getByRole('radio', { name: /^Only part of the time/ }).textContent).toBe('Only part of the time')
  })

  it('starts a period on the first evening and ends it on the last afternoon with a preview', async () => {
    const { container } = openLink(() => HttpResponse.json(page))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    const arrival = screen.getByRole('group', { name: 'Arrival' })
    expect(within(arrival).getByRole('button', { name: /^Day of arrival Fri, March 12/ })).toBeTruthy()
    expect(within(arrival).getByLabelText<HTMLInputElement>('Time of arrival').value).toBe('18:00')
    const departure = screen.getByRole('group', { name: 'Departure' })
    expect(within(departure).getByLabelText<HTMLInputElement>('Time of departure').value).toBe('15:00')
    expect(screen.getByRole('img', { name: 'Present from Fri 18:00 to Sun 15:00' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('asks only for two times on a gathering of one day and blocks a departure before arrival', async () => {
    let sent = false
    openLink(() => HttpResponse.json(gatheringOf('2027-07-03', '2027-07-03')))
    server.use(
      http.put('*/api/invitation/response', () => {
        sent = true
        return new HttpResponse(null, { status: 500 })
      }),
    )
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    expect(screen.queryByRole('button', { name: /^Day of/ })).toBeNull()
    expect(screen.getByRole('radio', { name: /Only part of the time/ }).textContent).toBe('Only part of the time')
    const leave = within(screen.getByRole('group', { name: 'Departure' })).getByLabelText<HTMLInputElement>('Time of departure')
    expect(screen.getByLabelText<HTMLInputElement>('Time of arrival').value).toBe('10:00')
    expect(leave.value).toBe('18:00')
    await userEvent.clear(leave)
    await userEvent.type(leave, '09:00')
    expect(leave.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(leave.getAttribute('aria-describedby')!)?.textContent).toBe('Departure lies before arrival. Choose a later time.')
    expect(screen.queryByRole('img', { name: /^Present from/ })).toBeNull()
    await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
    await userEvent.click(screen.getByRole('radio', { name: 'No car' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(document.activeElement).toBe(leave))
    expect(sent).toBe(false)
  })

  it('moves the day of departure with a later arrival and says so', async () => {
    openLink(() => HttpResponse.json(page))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Day of departure/ }))
    await userEvent.click(await screen.findByRole('button', { name: /March 13th, 2027/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Day of arrival/ }))
    await userEvent.click(await screen.findByRole('button', { name: /March 14th, 2027/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /^Day of departure Sun, March 14/ })).toBeTruthy())
    expect(screen.getByText('Departure set to Sun, March 14')).toBeTruthy()
  })

  it('keeps an end that was never stated', async () => {
    let sent: unknown = null
    openLink(() =>
      HttpResponse.json({ ...page, response: { status: 'accepted', arrival: '2027-03-13T06:00', departure: null, beds: 'none', bedCount: null, car: 'none', freeSeats: null, comment: null } }),
    )
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(sent as ResponseValues)
      }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Change response' }))
    expect((await screen.findByRole('radio', { name: /Only part of the time/ })).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByLabelText<HTMLInputElement>('Time of arrival').value).toBe('06:00')
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(sent).toMatchObject({ arrival: '2027-03-13T06:00', departure: null }))
  })
})

describe('stored responses on the response page', () => {
  const stored: ResponseValues = { status: 'tentative', arrival: null, departure: null, beds: 'need', bedCount: 1, car: 'none', freeSeats: null, comment: 'I will come later.' }

  it('shows the stored response as "Your response" and opens the form with its values on request', async () => {
    const { container } = openLink(() => HttpResponse.json({ ...page, response: stored }))
    const heading = await screen.findByRole('heading', { level: 2, name: 'Your response' })
    expect(heading.closest('[data-slot="alert"]')).toBeNull()
    const values = [...heading.closest('section')!.querySelectorAll('dt, dd')].map((cell) => cell.textContent)
    expect(values).toEqual(['Response', 'Maybe', 'Period', 'The whole time', 'Overnight stay', 'I need a bed', 'Car', 'No car', 'Comment', 'I will come later.'])
    expect(await violations(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Change response' }))
    const question = await screen.findByRole('heading', { level: 2, name: 'Are you coming, Clara?' })
    await waitFor(() => expect(document.activeElement).toBe(question))
    expect(screen.getByRole('radio', { name: 'Maybe' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'I need a bed' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)').value).toBe('I will come later.')
  })

  it('lists the own name under those who come after saving', async () => {
    let current: InvitationPage = page
    openLink(() => HttpResponse.json(current))
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const values = (await request.json()) as ResponseValues
        current = { ...page, response: values, attendees: { ...page.attendees!, coming: [...page.attendees!.coming, { name: 'Clara Lindner', status: 'accepted' }] } }
        return HttpResponse.json(values)
      }),
    )
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
    await userEvent.click(screen.getByRole('radio', { name: 'No car' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await screen.findByRole('heading', { level: 2, name: 'Response saved' })
    expect(await screen.findByText('Clara Lindner')).toBeTruthy()
  })

  it('offers no decline after the deadline to a member who declined', async () => {
    openLink(() =>
      HttpResponse.json({ ...page, state: 'deadlinePassed', gathering: { ...page.gathering, lastDayToAnswer: '2027-03-06' }, response: { ...stored, status: 'declined', beds: null, bedCount: null, car: null } }),
    )
    expect(await screen.findByRole('heading', { level: 2, name: 'The deadline has passed' })).toBeTruthy()
    expect(screen.getByText('Responses were possible until the end of Mar 6, 2027.')).toBeTruthy()
    expect(screen.getByText('Your response: No')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'I decline' })).toBeNull()
  })

  it.each([
    ['only the response that is stored', { ...stored, status: 'accepted' as const }, ['Your response: Yes, without a car']],
    ['nothing without a response', null, []],
  ])('says below the heading of an ended gathering %s', async (_, response, paragraphs) => {
    openLink(() => HttpResponse.json({ ...page, state: 'ended', attendees: null, response }))
    const heading = await screen.findByRole('heading', { level: 2, name: 'The gathering is over' })
    expect([...heading.parentElement!.children].slice(1).map((element) => element.textContent)).toEqual(paragraphs)
  })

  it('shows a failed save as an error alert in a region that was there before', async () => {
    openLink(() => HttpResponse.json(page))
    server.use(http.put('*/api/invitation/response', () => HttpResponse.error()))
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    const region = formAlert()
    expect(region.textContent).toBe('')
    await userEvent.type(screen.getByLabelText('Comment (optional)'), 'Krank')
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(region.querySelector('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error'))
    expect(screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)').value).toBe('Krank')
  })
})

async function changeResponse(answer: InvitationPage) {
  const sent: unknown[] = []
  const rendered = openLink(() => HttpResponse.json(answer))
  server.use(
    http.put('*/api/invitation/response', async ({ request }) => {
      const values = (await request.json()) as ResponseValues
      sent.push(values)
      return HttpResponse.json(values)
    }),
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Change response' }))
  return { ...rendered, sent }
}

describe('days of the period', () => {
  const stay: ResponseValues = { status: 'accepted', arrival: '2027-03-12T18:00', departure: '2027-03-13T15:00', beds: 'none', bedCount: null, car: 'none', freeSeats: null, comment: null }
  const outside = 'Choose a day from March 12 to March 14.'

  it('refuses a day after the gathering on saving and leaves the departure as it was', async () => {
    emulateCoarsePointer()
    const { container, sent } = await changeResponse({ ...page, response: stay })
    const arrival = await screen.findByLabelText<HTMLInputElement>('Day of arrival')
    const departure = screen.getByLabelText<HTMLInputElement>('Day of departure')
    expect([arrival.type, arrival.min, arrival.max]).toEqual(['date', '2027-03-12', '2027-03-14'])
    fireEvent.change(arrival, { target: { value: '2027-03-20' } })
    expect(screen.queryByText(outside)).toBeNull()
    expect(screen.queryByText(/^Departure lies before arrival/)).toBeNull()
    expect([departure.value, departure.min]).toEqual(['2027-03-13', '2027-03-12'])
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(document.getElementById(arrival.getAttribute('aria-describedby') ?? '')?.textContent).toBe(outside)
    await waitFor(() => expect(document.activeElement).toBe(arrival))
    expect(await violations(container)).toEqual([])
    expect(sent).toEqual([])
  })

  it('names a stored day outside a shortened gathering only on saving', async () => {
    const { sent } = await changeResponse({ ...page, response: { ...stay, arrival: '2027-03-10T18:00' } })
    await screen.findByRole('button', { name: /^Day of arrival Wed, March 10/ })
    expect(screen.queryByText(outside)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText(outside)).toBeTruthy()
    expect(sent).toEqual([])
  })

  it('asks for the day of a cleared arrival', async () => {
    emulateCoarsePointer()
    const { sent } = await changeResponse({ ...page, response: stay })
    fireEvent.change(await screen.findByLabelText('Day of arrival'), { target: { value: '' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(await screen.findByText('Choose both a day and a time.')).toBeTruthy()
    expect(sent).toEqual([])
  })

  it.each([
    ['drops an arrival before the only day of a shortened gathering', stay, { arrival: null, departure: '2027-03-13T15:00' }],
    ['takes a stay around the only day of a shortened gathering as the whole time', { ...stay, departure: '2027-03-14T15:00' }, { arrival: null, departure: null }],
  ])('%s', async (_, response, expected) => {
    const { sent } = await changeResponse({ ...gatheringOf('2027-03-13', '2027-03-13'), response })
    await userEvent.click(await screen.findByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject(expected)
  })

  it('takes the defaults of the new days for times that nobody entered', async () => {
    let current = page
    const { queryClient } = openLink(() => HttpResponse.json(current))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    current = gatheringOf('2027-03-12', '2027-03-12')
    await act(() => queryClient.invalidateQueries())
    expect(await screen.findByRole('img', { name: 'Present from Fri 10:00 to Fri 18:00' })).toBeTruthy()
    expect(screen.queryByText(/^Departure lies before arrival/)).toBeNull()
  })

  it('keeps typed times when a gathering of one day moves while the form is open', async () => {
    let current = gatheringOf('2027-03-13', '2027-03-13')
    const { queryClient } = openLink(() => HttpResponse.json(current))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    fireEvent.change(screen.getByLabelText('Time of arrival'), { target: { value: '12:00' } })
    fireEvent.change(screen.getByLabelText('Time of departure'), { target: { value: '14:00' } })
    current = gatheringOf('2027-03-20', '2027-03-20')
    await act(() => queryClient.invalidateQueries())
    await screen.findByRole('radio', { name: /^The whole time.*Saturday/ })
    expect(screen.getByRole('img', { name: 'Present from Sat 12:00 to Sat 14:00' })).toBeTruthy()
    let sent: unknown
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(sent as ResponseValues)
      }),
    )
    await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
    await userEvent.click(screen.getByRole('radio', { name: 'No car' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(sent).toMatchObject({ arrival: '2027-03-20T12:00', departure: '2027-03-20T14:00' }))
  })

  it('follows the days of the gathering while the form is open', async () => {
    let current: InvitationPage = { ...page, response: stay }
    const sent: unknown[] = []
    const { queryClient } = openLink(() => HttpResponse.json(current))
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const values = (await request.json()) as ResponseValues
        sent.push(values)
        return HttpResponse.json(values)
      }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Change response' }))
    await screen.findByRole('button', { name: /^Day of arrival Fri, March 12/ })
    current = { ...gatheringOf('2027-03-14', '2027-03-14'), response: stay }
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(screen.getByRole('radio', { name: /^The whole time/ }).getAttribute('aria-checked')).toBe('true'))
    current = { ...page, response: stay }
    await act(() => queryClient.invalidateQueries())
    expect(await screen.findByRole('button', { name: /^Day of arrival Fri, March 12/ })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ arrival: stay.arrival, departure: stay.departure })
  })

  it('names the days in German within one month and across two', () => {
    const days = { firstNumber: '12', firstDay: '12. März', lastDay: '14. März' }
    expect(deutsch('response-error-day-outside', { ...days, span: 'sameMonth' })).toBe('Wähle einen Tag vom 12. bis 14. März.')
    expect(deutsch('response-error-day-outside', { ...days, span: 'other', firstDay: '28. Februar' })).toBe('Wähle einen Tag vom 28. Februar bis 14. März.')
  })
})

describe('review of the period', () => {
  it('saves a late arrival on the last day without a departure', async () => {
    let sent: unknown = null
    openLink(() =>
      HttpResponse.json({ ...page, response: { status: 'accepted', arrival: '2027-03-14T16:00', departure: null, beds: 'none', bedCount: null, car: 'none', freeSeats: null, comment: null } }),
    )
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(sent as ResponseValues)
      }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Change response' }))
    expect(screen.queryByText(/^Departure lies before arrival/)).toBeNull()
    expect(screen.getByRole('img', { name: /^Present from Sun 16:00/ })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(sent).toMatchObject({ arrival: '2027-03-14T16:00', departure: null }))
  })

  it('asks only for a time on a gathering of one day and focuses that field', async () => {
    openLink(() => HttpResponse.json(gatheringOf('2027-07-03', '2027-07-03')))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
    await userEvent.click(screen.getByRole('radio', { name: 'No car' }))
    const arrive = screen.getByLabelText('Time of arrival')
    await userEvent.clear(arrive)
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    expect(screen.getByText('State a time.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(arrive))
  })
})

describe('switching links in one tab', () => {
  it('drops the saved response of the previous link', async () => {
    const other = 'e'.repeat(64)
    let first: InvitationPage = page
    openLink((request) =>
      request.headers.get('authorization') === `Bearer ${other}`
        ? HttpResponse.json({ ...page, firstName: 'Paul', response: null })
        : HttpResponse.json(first),
    )
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const values = (await request.json()) as ResponseValues
        first = { ...page, response: values }
        return HttpResponse.json(values)
      }),
    )
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await screen.findByRole('heading', { level: 2, name: 'Response saved' })
    await act(async () => {
      window.location.hash = other
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByRole('heading', { level: 2, name: 'Are you coming, Paul?' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 2, name: 'Response saved' })).toBeNull()
  })

  it('keeps the form of the current link when a save of the previous link finishes late', async () => {
    const other = 'e'.repeat(64)
    const stored: ResponseValues = { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, car: 'none', freeSeats: null, comment: null }
    const gate: { open?: () => void } = {}
    const { queryClient } = openLink((request) =>
      request.headers.get('authorization') === `Bearer ${other}`
        ? HttpResponse.json({ ...page, firstName: 'Paul', response: stored })
        : HttpResponse.json(page),
    )
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const values = (await request.json()) as ResponseValues
        await new Promise<void>((resolve) => {
          gate.open = resolve
        })
        return HttpResponse.json(values)
      }),
    )
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await act(async () => {
      window.location.hash = other
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Change response' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Are you coming, Paul?' })).toBeTruthy()
    await releaseSave(queryClient, gate)
    expect(screen.getByRole('heading', { level: 2, name: 'Are you coming, Paul?' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 2, name: 'Your response' })).toBeNull()
  })

  it('keeps a new draft when a save of the same link finishes after leaving and returning', async () => {
    const other = 'e'.repeat(64)
    const gate: { open?: () => void } = {}
    let first: InvitationPage = page
    const { queryClient } = openLink((request) =>
      request.headers.get('authorization') === `Bearer ${other}` ? HttpResponse.json({ ...page, firstName: 'Paul' }) : HttpResponse.json(first),
    )
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const values = (await request.json()) as ResponseValues
        await new Promise<void>((resolve) => {
          gate.open = resolve
        })
        first = { ...page, response: values }
        return HttpResponse.json(values)
      }),
    )
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await openFragment(other)
    await screen.findByRole('heading', { level: 2, name: 'Are you coming, Paul?' })
    await openFragment(secret)
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.type(screen.getByLabelText('Comment (optional)'), 'Entwurf')
    await releaseSave(queryClient, gate)
    expect(screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)').value).toBe('Entwurf')
  })

  it('keeps a form opened before the deadline once the deadline passes', async () => {
    const stored: ResponseValues = { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, car: 'none', freeSeats: null, comment: null }
    let current: InvitationPage = { ...page, response: stored }
    const { queryClient } = openLink(() => HttpResponse.json(current))
    await userEvent.click(await screen.findByRole('button', { name: 'Change response' }))
    current = { ...current, state: 'deadlinePassed', gathering: { ...page.gathering, lastDayToAnswer: '2027-03-06' } }
    await act(async () => queryClient.invalidateQueries())
    await userEvent.click(await screen.findByRole('button', { name: 'I decline' }))
    await userEvent.type(screen.getByLabelText('Comment (optional)'), 'Entwurf')
    current = { ...current, response: { ...stored, status: 'declined', beds: null, car: null } }
    await act(async () => queryClient.invalidateQueries())
    expect(screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)').value).toBe('Entwurf')
  })

  it('shows a stored decline read-only after leaving a pending decline and returning', async () => {
    const other = 'e'.repeat(64)
    const gate: { open?: () => void } = {}
    let first: InvitationPage = { ...page, state: 'deadlinePassed', gathering: { ...page.gathering, lastDayToAnswer: '2027-03-06' }, response: null }
    const { queryClient } = openLink((request) =>
      request.headers.get('authorization') === `Bearer ${other}` ? HttpResponse.json({ ...page, firstName: 'Paul' }) : HttpResponse.json(first),
    )
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const values = (await request.json()) as ResponseValues
        await new Promise<void>((resolve) => {
          gate.open = resolve
        })
        first = { ...first, response: values }
        return HttpResponse.json(values)
      }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'I decline' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save decline' }))
    await openFragment(other)
    await screen.findByRole('heading', { level: 2, name: 'Are you coming, Paul?' })
    await releaseSave(queryClient, gate)
    await openFragment(secret)
    expect(await screen.findByText('Your response: No')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'I decline' })).toBeNull()
  })

  it('accepts no edit while a save is pending', async () => {
    const gate: { open?: () => void } = {}
    const { queryClient } = openLink(() => HttpResponse.json(page))
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const values = (await request.json()) as ResponseValues
        await new Promise<void>((resolve) => {
          gate.open = resolve
        })
        return HttpResponse.json(values)
      }),
    )
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    const comment = screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)')
    await userEvent.type(comment, 'A')
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(gate.open).toBeDefined())
    expect(comment.matches(':disabled')).toBe(true)
    await userEvent.type(comment, 'B')
    expect(comment.value).toBe('A')
    expect(screen.getByRole('radio', { name: 'Yes' }).matches(':disabled')).toBe(true)
    await releaseSave(queryClient, gate)
  })

  it('confirms a late decline even when the refetch arrives before the form hears of the save', async () => {
    const gate: { open?: () => void } = {}
    let current: InvitationPage = { ...page, state: 'deadlinePassed', gathering: { ...page.gathering, lastDayToAnswer: '2027-03-06' }, response: null }
    const { queryClient } = openLink(() => HttpResponse.json(current))
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const values = (await request.json()) as ResponseValues
        current = { ...current, response: values }
        await new Promise<void>((resolve) => {
          gate.open = resolve
        })
        return HttpResponse.json(values)
      }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'I decline' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save decline' }))
    await waitFor(() => expect(gate.open).toBeDefined())
    await act(async () => queryClient.invalidateQueries())
    await releaseSave(queryClient, gate)
    expect(await screen.findByRole('heading', { level: 2, name: 'Response saved' })).toBeTruthy()
  })

  it('shows the response of the server after a save, also when an organizer changed it since', async () => {
    let current: InvitationPage = page
    const { queryClient } = openLink(() => HttpResponse.json(current))
    server.use(
      http.put('*/api/invitation/response', async ({ request }) => {
        const values = (await request.json()) as ResponseValues
        current = { ...page, response: values }
        return HttpResponse.json(values)
      }),
    )
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
    await userEvent.click(screen.getByRole('radio', { name: 'No car' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    const heading = await screen.findByRole('heading', { level: 2, name: 'Response saved' })
    expect(heading.closest('section')!.querySelector('dd')?.textContent).toBe('Yes')
    current = { ...page, response: { status: 'declined', arrival: null, departure: null, beds: null, bedCount: null, car: null, freeSeats: null, comment: null } }
    await act(async () => queryClient.invalidateQueries())
    const returned = await screen.findByRole('heading', { level: 2, name: 'Your response' })
    expect(returned.closest('section')!.querySelector('dd')?.textContent).toBe('No')
    expect(screen.queryByRole('heading', { level: 2, name: 'Response saved' })).toBeNull()
  })

  it('shows the newer response after the deadline when an organizer replaced a decline', async () => {
    let current: InvitationPage = { ...page, state: 'deadlinePassed', gathering: { ...page.gathering, lastDayToAnswer: '2027-03-06' }, response: null }
    const { queryClient } = openLink(() => HttpResponse.json(current))
    server.use(http.put('*/api/invitation/response', async ({ request }) => HttpResponse.json((current = { ...current, response: (await request.json()) as ResponseValues }).response)))
    await userEvent.click(await screen.findByRole('button', { name: 'I decline' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save decline' }))
    await screen.findByRole('heading', { level: 2, name: 'Response saved' })
    current = { ...current, response: { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, car: 'none', freeSeats: null, comment: null } }
    await act(async () => queryClient.invalidateQueries())
    expect(await screen.findByRole('button', { name: 'I decline' })).toBeTruthy()
    expect(screen.getByText('Your response remains: Yes, without a car')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'I decline' }))
    await userEvent.type(screen.getByLabelText('Comment (optional)'), 'Entwurf')
    current = { ...current, response: { status: 'declined', arrival: null, departure: null, beds: null, bedCount: null, car: null, freeSeats: null, comment: null } }
    await act(async () => queryClient.invalidateQueries())
    expect(screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)').value).toBe('Entwurf')
  })
})

const at = (dateTime: string, timeZone = 'Europe/Berlin') => ({ dateTime, timeZone })

function timed(start: ReturnType<typeof at>, end: ReturnType<typeof at>, changes: Partial<InvitationPage> = {}): InvitationPage {
  return { ...page, ...changes, gathering: { ...page.gathering, projectNames: ['Passion'], start, end } }
}

function periodFields() {
  return ['Time of arrival', 'Time of departure'].map((label) => screen.getByLabelText<HTMLInputElement>(label).value)
}

async function openPeriod(shown: InvitationPage) {
  openLink(() => HttpResponse.json(shown))
  await accept()
  await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
}

function markedPage(start: string, end: string): InvitationPage {
  return { ...page, gathering: { ...page.gathering, places: ['Harz'], placesProbable: true, daysProbable: true, start: { date: start }, end: { date: end }, lastDayToAnswer: '2027-03-06' } }
}

async function lineBelowStrip(shown: InvitationPage, language: 'en' | 'de') {
  const { switchTo } = openLink(() => HttpResponse.json(shown))
  await screen.findByRole('img', { name: /2027/ })
  switchTo(language)
  const strip = screen.getByRole('img', { name: /2027/ })
  return plain(strip.parentElement!.nextElementSibling?.textContent)
}

describe('days and places that are not fixed yet on the response page', () => {
  it.each([
    ['en', 'March 2027, probably Harz', 'Probably March 12 to 14'],
    ['de', 'März 2027, voraussichtlich Harz', 'Voraussichtlich 12. bis 14. März'],
  ] as const)('stand after the month and below the strip in %s', async (language, places, days) => {
    expect(await lineBelowStrip(markedPage('2027-03-12', '2027-03-14'), language)).toBe(days)
    expect(screen.getByText(places)).toBeTruthy()
  })

  it.each([
    ['en', 'Probably June 19'],
    ['de', 'Voraussichtlich 19. Juni'],
  ] as const)('name a single day in %s', async (language, days) => {
    expect(await lineBelowStrip(markedPage('2027-06-19', '2027-06-19'), language)).toBe(days)
  })

  it('leave the last day to answer and the name of the strip without the mark', async () => {
    await lineBelowStrip(markedPage('2027-03-12', '2027-03-14'), 'en')
    expect(screen.getAllByText(/robably/)).toHaveLength(2)
    expect(screen.getByRole('img', { name: /2027/ }).ariaLabel).not.toMatch(/probably/i)
  })

  it('stand in the second line of "the whole time"', async () => {
    openLink(() => HttpResponse.json(markedPage('2027-03-12', '2027-03-14')))
    await accept()
    expect(plain(screen.getByRole('radio', { name: /^The whole time/ }).textContent)).toBe('The whole timeProbably Friday to Sunday')
  })
})

describe('times of a gathering on the response page', () => {
  const weekend = [at('2027-03-12T18:00:00+01:00'), at('2027-03-14T15:00:00+01:00')] as const

  it.each([
    ['open', false],
    ['cancelled', true],
  ] as const)('stand directly below the day strip of an %s gathering', async (state, muted) => {
    openLink(() => HttpResponse.json(timed(...weekend, { state })))
    const line = (await screen.findByRole('img', { name: /March 12/ })).parentElement!.nextElementSibling!
    expect(plain(line.textContent)).toBe('Fri 18:00 to Sun 15:00')
    expect(line.classList.contains('text-muted-foreground')).toBe(muted)
    expect(line.nextElementSibling?.textContent).toBe('Part of Passion')
  })

  it('name a zone that differs from the one the answer gives for the instance', async () => {
    openLink(() => HttpResponse.json(timed(at('2027-03-12T18:00:00+02:00', 'Europe/Helsinki'), at('2027-03-14T15:00:00+02:00', 'Europe/Helsinki'))))
    const line = (await screen.findByRole('img', { name: /March 12/ })).parentElement!.nextElementSibling!
    expect(plain(line.textContent)).toBe('Fri 18:00 to Sun 15:00 (both Helsinki time)')
  })

  it('are the second line of "the whole time"', async () => {
    openLink(() => HttpResponse.json(timed(...weekend)))
    await accept()
    expect(plain(screen.getByRole('radio', { name: /^The whole time/ }).textContent)).toBe('The whole timeFri 18:00 to Sun 15:00')
  })

  it.each([
    ['an evening', at('2027-06-19T19:00:00+02:00'), at('2027-06-19T21:30:00+02:00'), ['19:00', '21:30']],
    ['times between the steps', at('2027-03-12T18:15:00+01:00'), at('2027-03-14T14:45:00+01:00'), ['18:00', '15:00']],
    ['an end just after a step', at('2027-03-12T18:45:00+01:00'), at('2027-03-14T14:05:00+01:00'), ['18:30', '14:30']],
    ['an end close to midnight', at('2027-03-12T18:00:00+01:00'), at('2027-03-14T23:45:00+01:00'), ['18:00', '23:30']],
    ['digits in the wrong order', at('2027-06-19T18:00:00+02:00'), at('2027-06-19T17:30:00+01:00', 'Europe/Lisbon'), ['10:00', '18:00']],
    ['a short gathering late in the evening', at('2027-06-19T23:35:00+02:00'), at('2027-06-19T23:50:00+02:00'), ['10:00', '18:00']],
  ])('start a period with %s', async (_, start, end, fields) => {
    await openPeriod(timed(start, end))
    expect(periodFields()).toEqual(fields)
    expect(screen.queryByText(/must lie after/)).toBeNull()
  })

  it('leave a stored period as it is', async () => {
    const response = { status: 'accepted', arrival: '2027-03-12T20:00', departure: null, beds: 'none', car: 'none', comment: null } as const
    openLink(() => HttpResponse.json(timed(...weekend, { response })))
    await userEvent.click(await screen.findByRole('button', { name: 'Change response' }))
    expect(periodFields()[0]).toBe('20:00')
  })
})

async function openForm(answer: () => Response = () => new HttpResponse(null, { status: 500 })) {
  const sent: ResponseValues[] = []
  openLink(() => HttpResponse.json(page))
  server.use(
    http.put('*/api/invitation/response', async ({ request }) => {
      sent.push((await request.json()) as ResponseValues)
      return answer()
    }),
  )
  await accept()
  await userEvent.click(screen.getByRole('radio', { name: 'Neither' }))
  await userEvent.click(screen.getByRole('radio', { name: 'No car' }))
  return sent
}

async function saveResponse() {
  await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
}

describe('check of a response before the request', () => {
  const wrongTime = 'Choose a time within the days of the gathering in steps of 30 minutes.'

  it('refuses a time between the steps until it lies on one', async () => {
    const sent = await openForm()
    await userEvent.click(screen.getByRole('radio', { name: /^Only part/ }))
    const time = screen.getByLabelText('Time of arrival')
    fireEvent.change(time, { target: { value: '18:10' } })
    expect(screen.queryByText(wrongTime)).toBeNull()
    await saveResponse()
    expect(await screen.findByText(wrongTime)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(time))
    expect(time.getAttribute('aria-invalid')).toBe('true')
    expect(sent).toEqual([])
    fireEvent.change(time, { target: { value: '18:30' } })
    expect(screen.queryByText(wrongTime)).toBeNull()
    await saveResponse()
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.arrival).toBe('2027-03-12T18:30')
  })

  it('refuses a control character in the comment', async () => {
    const sent = await openForm()
    const comment = screen.getByLabelText('Comment (optional)')
    fireEvent.change(comment, { target: { value: 'See\u0007you' } })
    await saveResponse()
    await waitFor(() => expect(document.activeElement).toBe(comment))
    expect(document.getElementById(comment.getAttribute('aria-describedby')!)?.textContent).toBe('This value is not valid.')
    expect(sent).toEqual([])
    fireEvent.change(comment, { target: { value: ' See\n\tyou ' } })
    await saveResponse()
    await waitFor(() => expect(sent.map((values) => values.comment)).toEqual(['See\n\tyou']))
  })

  it('takes no more characters outside the Basic Multilingual Plane than the server', async () => {
    const sent = await openForm()
    const comment = screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)')
    await userEvent.click(comment)
    await userEvent.paste('\u{1d11e}'.repeat(1001))
    expect(comment.value).toBe('\u{1d11e}'.repeat(1000))
    await saveResponse()
    await waitFor(() => expect(sent.map((values) => values.comment)).toEqual(['\u{1d11e}'.repeat(1000)]))
  })

  it('drops the refusal of the server once the value changes', async () => {
    await openForm(() => HttpResponse.json({ errors: [{ field: 'comment', code: 'tooLong' }] }, { status: 422 }))
    const comment = screen.getByLabelText('Comment (optional)')
    fireEvent.change(comment, { target: { value: 'Late' } })
    await saveResponse()
    expect(await screen.findByText('The comment can have at most 2000 characters.')).toBeTruthy()
    fireEvent.change(comment, { target: { value: 'Later' } })
    expect(comment.getAttribute('aria-invalid')).toBeNull()
  })

  it.each([
    ['I need a bed', 'How many beds?', '0', 'State how many beds, from 1 to 20.'],
    ['Yes, by car', 'How many seats are free, not counting you?', '9', 'State the free seats, from 0 to 8.'],
  ])('keeps its own message for a number after "%s"', async (choice, label, value, text) => {
    const sent = await openForm()
    await userEvent.click(screen.getByRole('radio', { name: choice }))
    const count = screen.getByLabelText(label)
    fireEvent.change(count, { target: { value } })
    await saveResponse()
    expect(await screen.findByText(text)).toBeTruthy()
    expect(sent).toEqual([])
  })

  it('tells which questions are required', async () => {
    await openForm()
    expect(screen.getByRole('radiogroup', { name: 'Do you come by car?' }).ariaRequired).toBe('true')
    expect(screen.getByLabelText('Comment (optional)').ariaRequired).toBeNull()
  })

  it('keeps the refusal of the server at an unchanged value while the client refuses another', async () => {
    const sent = await openForm(() => HttpResponse.json({ errors: [{ field: 'arrival', code: 'invalid' }] }, { status: 422 }))
    await userEvent.click(screen.getByRole('radio', { name: /^Only part/ }))
    fireEvent.change(screen.getByLabelText('Time of arrival'), { target: { value: '18:30' } })
    await saveResponse()
    expect(await screen.findByText(wrongTime)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Comment (optional)'), { target: { value: 'See\u0007you' } })
    await saveResponse()
    expect(await screen.findByText('This value is not valid.')).toBeTruthy()
    expect(screen.getByText(wrongTime)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/^Day of arrival/)))
    expect(sent).toHaveLength(1)
  })

  it('moves the focus to the refused question on every save and leaves it alone after that', async () => {
    openLink(() => HttpResponse.json(page))
    await accept()
    for (const _ of [1, 2, 3]) {
      await saveResponse()
      await waitFor(() => expect(screen.getByRole('radiogroup', { name: 'Overnight stay' }).contains(document.activeElement)).toBe(true))
    }
    const comment = screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)')
    await userEvent.type(comment, 'hello')
    expect(comment.value).toBe('hello')
    expect(document.activeElement).toBe(comment)
  })

  it('shows no error at a question that appears after the refused save', async () => {
    openLink(() => HttpResponse.json(page))
    await accept()
    await saveResponse()
    expect(await screen.findByText('Choose whether you need or offer beds.')).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'I need a bed' }))
    expect(screen.getByLabelText('How many beds?').getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByText('State how many beds, from 1 to 20.')).toBeNull()
  })

  it('shows no error at questions that appear after a failed save', async () => {
    openLink(() => HttpResponse.json(page))
    server.use(http.put('*/api/invitation/response', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await saveResponse()
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await accept()
    expect(screen.queryByText('Choose whether you come by car.')).toBeNull()
  })

  it('moves the focus to an empty time and marks it as required next to its day', async () => {
    await openForm()
    await userEvent.click(screen.getByRole('radio', { name: /^Only part/ }))
    const time = screen.getByLabelText('Time of arrival')
    expect(time.ariaRequired).toBe('true')
    fireEvent.change(time, { target: { value: '' } })
    await saveResponse()
    expect(await screen.findByText('Choose both a day and a time.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(time))
  })

  it('names only the step at a departure that also lies before the arrival', async () => {
    openLink(() => HttpResponse.json(gatheringOf('2027-03-12', '2027-03-12')))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /^Only part/ }))
    fireEvent.change(screen.getByLabelText('Time of arrival'), { target: { value: '18:00' } })
    const departure = screen.getByLabelText('Time of departure')
    fireEvent.change(departure, { target: { value: '17:45' } })
    expect(document.getElementById(departure.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Departure lies before arrival. Choose a later time.')
    await saveResponse()
    await waitFor(() => expect(document.getElementById(departure.getAttribute('aria-describedby') ?? '')?.textContent).toBe(wrongTime))
    expect(screen.queryByText(/^Departure lies before arrival/)).toBeNull()
  })

  it('names the maximum for too many beds as the server does', async () => {
    const sent = await openForm()
    await userEvent.click(screen.getByRole('radio', { name: 'I need a bed' }))
    fireEvent.change(screen.getByLabelText('How many beds?'), { target: { value: '21' } })
    await saveResponse()
    expect(await screen.findByText('State at most 20 beds.')).toBeTruthy()
    expect(sent).toEqual([])
  })
})

describe('refused response and switch of the language', () => {
  it.each([
    ['a link replaced meanwhile', gone, 'You can no longer answer for this gathering through this link. Look for a newer mail. If you find none, ask the people who plan the gathering.'],
    ['a refusal without a reason', withoutReason, notAcceptedInForm],
  ])('names %s and keeps every value', async (_, answer, text) => {
    openLink(() => HttpResponse.json(page))
    server.use(http.put('*/api/invitation/response', answer))
    await userEvent.click(await screen.findByRole('radio', { name: 'No' }))
    await userEvent.type(screen.getByLabelText('Comment (optional)'), 'Urlaub')
    const save = screen.getByRole('button', { name: 'Save response' })
    await userEvent.click(save)
    await waitFor(() => expect(formAlert().textContent).toBe(text))
    expect(screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)').value).toBe('Urlaub')
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('names every missing answer in the language chosen afterwards', async () => {
    const { switchTo } = openLink(() => HttpResponse.json(page))
    await accept()
    await userEvent.click(screen.getByRole('button', { name: 'Save response' }))
    await screen.findByText('Choose whether you come by car.')
    switchTo('de')
    for (const id of ['response-error-car', 'response-error-beds']) expect(screen.getByText(deutsch(id))).toBeTruthy()
  })

  it('states a moved departure with its day in the language chosen afterwards', async () => {
    emulateCoarsePointer()
    const { switchTo } = openLink(() => HttpResponse.json(page))
    await accept()
    await userEvent.click(screen.getByRole('radio', { name: /Only part of the time/ }))
    fireEvent.change(screen.getByLabelText('Day of departure'), { target: { value: '2027-03-12' } })
    fireEvent.change(screen.getByLabelText('Day of arrival'), { target: { value: '2027-03-13' } })
    const note = await screen.findByText(/^Departure set to .*March 13/)
    switchTo('de')
    expect(note.textContent).toMatch(/13\. März/)
  })
})

describe('running download of the calendar file', () => {
  showSignsAtOnce()

  it('keeps the focus, shows the sign and saves one file after two presses', async () => {
    const saved: string[] = []
    Object.assign(URL, { createObjectURL: () => 'blob:calendar', revokeObjectURL: () => {} })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      saved.push(this.download)
    })
    onTestFinished(() => click.mockRestore())
    const request = heldRequest('*/api/invitation/calendar')
    server.use(request.handler)
    openLink(() => HttpResponse.json({ ...page, calendar: true }))
    const button = await screen.findByRole('button', { name: 'Add to calendar' })
    await userEvent.dblClick(button)
    await waitFor(() => expect(spinningControls()).toEqual([button]))
    expect(document.activeElement).toBe(button)
    await request.asked()
    request.answer(new HttpResponse('BEGIN:VCALENDAR\r\n', { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } }))
    await waitFor(() => expect(spinningControls()).toEqual([]))
    expect(saved).toEqual(['gathering.ics'])
    expect(request.count()).toBe(1)
  })

  it('leaves the button of another personal link free while the download of the first one runs', async () => {
    const request = heldRequest('*/api/invitation/calendar')
    server.use(request.handler)
    openLink(({ headers }) => HttpResponse.json({ ...page, firstName: headers.get('authorization') === `Bearer ${secret}` ? 'Clara' : 'Paul', calendar: true }))
    await userEvent.click(await screen.findByRole('button', { name: 'Add to calendar' }))
    await request.asked()
    await openFragment('e'.repeat(64))
    await screen.findByRole('heading', { level: 2, name: 'Are you coming, Paul?' })
    const button = screen.getByRole('button', { name: 'Add to calendar' })
    expect(isLocked(button)).toBe(false)
    expect(spinningControls()).toEqual([])
    await userEvent.click(button)
    await waitFor(() => expect(request.count()).toBe(2))
  })

  it('keeps the button locked after a return from another personal link while the download still runs', async () => {
    const request = heldRequest('*/api/invitation/calendar')
    server.use(request.handler)
    openLink(({ headers }) => HttpResponse.json({ ...page, firstName: headers.get('authorization') === `Bearer ${secret}` ? 'Clara' : 'Paul', calendar: true }))
    await userEvent.click(await screen.findByRole('button', { name: 'Add to calendar' }))
    await request.asked()
    await openFragment('e'.repeat(64))
    await screen.findByRole('heading', { level: 2, name: 'Are you coming, Paul?' })
    await openFragment(secret)
    await screen.findByRole('heading', { level: 2, name: 'Are you coming, Clara?' })
    const button = screen.getByRole('button', { name: 'Add to calendar' })
    expect(isLocked(button)).toBe(true)
    expect(spinningControls()).toEqual([button])
    await userEvent.click(button)
    request.answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(isLocked(button)).toBe(false))
    expect(request.count()).toBe(1)
  })

  it('shows no failure of the download of the first personal link on the page of another one', async () => {
    server.use(http.get('*/api/invitation/calendar', withoutReason))
    openLink(({ headers }) => HttpResponse.json({ ...page, firstName: headers.get('authorization') === `Bearer ${secret}` ? 'Clara' : 'Paul', calendar: true }))
    await userEvent.click(await screen.findByRole('button', { name: 'Add to calendar' }))
    await waitFor(() => expect(screen.getAllByRole('alert').map((alert) => alert.textContent).join('')).not.toBe(''))
    await openFragment('e'.repeat(64))
    await screen.findByRole('heading', { level: 2, name: 'Are you coming, Paul?' })
    expect(screen.queryAllByRole('alert').map((alert) => alert.textContent).join('')).toBe('')
  })
})

describe('response page that fails to load again', () => {
  const answered: InvitationPage = { ...page, response: { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, comment: null } }
  const forms = [
    { name: 'open', shown: page, choose: () => screen.findByRole('radio', { name: 'Yes' }), save: 'Save response' },
    { name: 'closed to all but a decline', shown: { ...answered, state: 'deadlinePassed' as const }, choose: () => screen.findByRole('button', { name: 'I decline' }), save: 'Save decline' },
  ]

  it.each(forms)('keeps the input of a form that is $name between a warning above the first section and one below "$save" until a load works', async ({ shown, choose, save }) => {
    let fails = false
    const { queryClient } = openLink(() => (fails ? failure() : HttpResponse.json(shown)))
    await userEvent.click(await choose())
    const comment = screen.getByLabelText<HTMLTextAreaElement>('Comment (optional)')
    await userEvent.type(comment, 'Komme später')
    fails = true
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(lastStateWarnings()).toHaveLength(2))
    const [above, below] = lastStateWarnings()
    expect(above!.compareDocumentPosition(document.querySelector('main section')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(retryIn(above!)).toBeTruthy()
    expect(screen.getByRole('button', { name: save }).compareDocumentPosition(below!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(below!).queryByRole('button')).toBeNull()
    expect(below!.closest('[role="alert"], [role="status"]')).toBeNull()
    expect(document.activeElement).toBe(comment)
    fails = false
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(lastStateWarnings()).toHaveLength(0))
    expect(document.contains(comment)).toBe(true)
    expect(comment.value).toBe('Komme später')
    expect((await choose()).matches('[aria-checked="true"], [aria-pressed="true"]')).toBe(true)
  })

  it('opens the page of an invalid link in place of a form with input once the server no longer knows the link', async () => {
    let replaced = false
    const { queryClient } = openLink(() => (replaced ? gone() : HttpResponse.json(page)))
    await accept()
    await userEvent.type(screen.getByLabelText('Comment (optional)'), 'Komme später')
    replaced = true
    await act(() => queryClient.invalidateQueries())
    expect(await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })).toBeTruthy()
    expect(screen.queryByRole('form')).toBeNull()
    expect(lastStateWarnings()).toHaveLength(0)
  })
})

describe('wait of the response page', () => {
  it('keeps the main area empty below the header until an answer within the second', async () => {
    const { clock, invitation } = openHeldLink()
    await invitation.asked()
    await clock.pass(900)
    expect(screen.getByRole('combobox', { name: 'Language' })).toBeTruthy()
    expect(screen.getByRole('main').childElementCount).toBe(0)
    invitation.answer(HttpResponse.json(page))
    expect(await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })).toBeTruthy()
    expect(loadingRegion().textContent).toBe('')
  })

  it.each([
    { answer: () => HttpResponse.json(page), heading: 'Rehearsal weekend' },
    { answer: () => failure(), heading: 'The page is not loading right now' },
    { answer: () => gone(), heading: 'This link is not valid' },
  ])('keeps an announced skeleton of two cards for 500 ms before "$heading"', async ({ answer, heading }) => {
    silenceProvokedErrors('The API answered with status 500')
    const { clock, invitation } = openHeldLink()
    server.use(http.get('*/api/project', gone))
    await invitation.asked()
    await clock.pass(999)
    expect(skeleton()).toBeNull()
    await clock.pass(1)
    expect(skeleton()!.querySelectorAll('section')).toHaveLength(2)
    expect([...skeleton()!.querySelectorAll('section')].map((card) => card.querySelectorAll('[data-slot="skeleton"]').length)).toEqual([3, 4])
    expect(loadingRegion().textContent).toBe('The page is loading.')
    await clock.pass(100)
    invitation.answer(answer())
    await clock.pass(399)
    expect(skeleton()).toBeTruthy()
    await clock.pass(1)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeTruthy()
    expect(skeleton()).toBeNull()
  })

  it('shows a failure within the second at once', async () => {
    silenceProvokedErrors('The API answered with status 500')
    const { clock, invitation } = openHeldLink()
    await invitation.asked()
    await clock.pass(200)
    invitation.answer(failure())
    expect(await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })).toBeTruthy()
    expect(skeleton()).toBeNull()
  })

  it('calls a link without a secret invalid before any time passes', async () => {
    stopClock()
    server.use(
      getLegalLinksMockHandler({}),
      http.get('*/api/session', () => new HttpResponse(null, { status: 401 })),
    )
    renderInBrowser('/invitation')
    expect(await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })).toBeTruthy()
  })

  it('leaves the focus where it was when the skeleton appears and when the page replaces it', async () => {
    const { clock, invitation } = openHeldLink()
    await invitation.asked()
    await clock.pass(1000)
    expect(skeleton()).toBeTruthy()
    expect(document.activeElement).toBe(document.body)
    const language = screen.getByRole('combobox', { name: 'Language' })
    act(() => language.focus())
    invitation.answer(HttpResponse.json(page))
    await clock.pass(500)
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    expect(document.activeElement).toBe(language)
    expect(focusedHeading()).toBeUndefined()
  })
})

describe('wait for another link in the same tab', () => {
  const other = 'e'.repeat(64)

  it('starts a new second with an empty main area and shows held data at once after the return', async () => {
    const { clock, invitation } = openHeldLink()
    await invitation.asked()
    await clock.pass(1000)
    invitation.answer(HttpResponse.json(page))
    await clock.pass(500)
    await screen.findByRole('heading', { level: 2, name: 'Are you coming, Clara?' })
    expect(loadingRegion().textContent).toBe('Everything is loaded.')
    await openFragmentInBrowser(other)
    expect(screen.getByRole('main').childElementCount).toBe(0)
    expect(loadingRegion().textContent).toBe('')
    await clock.pass(999)
    expect(skeleton()).toBeNull()
    await clock.pass(1)
    expect(skeleton()).toBeTruthy()
    await openFragmentInBrowser(secret)
    expect(screen.getByRole('heading', { level: 2, name: 'Are you coming, Clara?' })).toBeTruthy()
    expect(skeleton()).toBeNull()
  })

  it('shows a second link that answers within its own second without a skeleton', async () => {
    const { clock, invitation } = openHeldLink()
    await invitation.asked()
    invitation.answer(HttpResponse.json(page))
    await screen.findByRole('heading', { level: 2, name: 'Are you coming, Clara?' })
    await clock.pass(5000)
    await openFragmentInBrowser(other)
    await waitFor(() => expect(invitation.count()).toBe(2))
    await clock.pass(900)
    expect(screen.getByRole('main').childElementCount).toBe(0)
    invitation.answer(paul())
    expect(await screen.findByRole('heading', { level: 2, name: 'Are you coming, Paul?' })).toBeTruthy()
  })

  it('takes the skeleton of the first link away and ignores its late answer', async () => {
    const { clock } = openHeldLink()
    const [first, second] = [heldRequest('*/api/invitation'), heldRequest('*/api/invitation')]
    server.use(http.get('*/api/invitation', (info) => (info.request.headers.get('authorization') === `Bearer ${secret}` ? undefined : second.handler.run({ ...info, requestId: 'second' }).then((result) => result?.response))), first.handler)
    await first.asked()
    await clock.pass(1000)
    expect(skeleton()).toBeTruthy()
    await openFragmentInBrowser(other)
    expect(screen.getByRole('main').childElementCount).toBe(0)
    first.answer(HttpResponse.json(page))
    await clock.pass(999)
    expect(screen.getByRole('main').childElementCount).toBe(0)
    await clock.pass(1)
    expect(skeleton()).toBeTruthy()
    expect(mainText()).not.toContain('Rehearsal weekend')
  })

  it('gives a second link after a failed first one a second of its own in place of the notice', async () => {
    silenceProvokedErrors('The API answered with status 500')
    const { clock, invitation } = openHeldLink()
    await invitation.asked()
    invitation.answer(failure())
    await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })
    await clock.pass(5000)
    await openFragmentInBrowser(other)
    await waitFor(() => expect(invitation.count()).toBe(2))
    expect(screen.getByRole('main').childElementCount).toBe(0)
    await clock.pass(999)
    expect(screen.getByRole('main').childElementCount).toBe(0)
    await clock.pass(1)
    expect(skeleton()).toBeTruthy()
    invitation.answer(paul())
    await clock.pass(500)
    expect(await screen.findByRole('heading', { level: 2, name: 'Are you coming, Paul?' })).toBeTruthy()
  })
})

describe('wait for a gathering that moved into a project', () => {
  it('opens the project without a skeleton when all answers arrive within the second', async () => {
    const { clock, invitation, project } = openHeldLink('orga@example.org')
    const legalLinks = heldRequest('*/api/legal-links')
    server.use(legalLinks.handler)
    const seen = recordMain()
    await invitation.asked()
    await clock.pass(400)
    invitation.answer(gone())
    await project.asked()
    await clock.pass(400)
    project.answer(HttpResponse.json({ ...movedProject(null), inLineUp: true }))
    await clock.pass(100)
    expect(screen.getByRole('main').childElementCount).toBe(0)
    legalLinks.answer(HttpResponse.json({ contactMail: 'orga@example.org' }))
    await projectTitle()
    expect(screen.getByRole('link', { name: 'orga@example.org' })).toBeTruthy()
    expect(seen).not.toContain('skeleton')
  })

  it('keeps one clock and one skeleton until the page of a slow project replaces it', async () => {
    const { clock, invitation, project, router } = openHeldLink()
    const seen = recordMain()
    const said = recordAnnouncements()
    await invitation.asked()
    await clock.pass(900)
    invitation.answer(gone())
    await project.asked()
    await clock.pass(100)
    const standing = skeleton()
    expect(standing).toBeTruthy()
    await clock.pass(100)
    project.answer(movedAnswer())
    await clock.pass(399)
    expect(skeleton()).toBe(standing)
    await clock.pass(1)
    await projectTitle()
    expect(router.state.location.pathname).toBe('/project')
    expect(seen.slice(seen.indexOf('skeleton'))).toEqual(['skeleton', 'content'])
    await waitFor(() => expect(said).toEqual(['The page is loading.', 'Everything is loaded.']))
  })

  it('keeps the same skeleton when the link turns out to be unknown while it stands', async () => {
    const { clock, invitation, project } = openHeldLink()
    const seen = recordMain()
    await invitation.asked()
    await clock.pass(1000)
    await clock.pass(500)
    const standing = skeleton()
    invitation.answer(gone())
    await project.asked()
    await clock.pass(2000)
    expect(skeleton()).toBe(standing)
    project.answer(movedAnswer())
    await projectTitle()
    expect(seen.slice(seen.indexOf('skeleton'))).toEqual(['skeleton', 'content'])
  })

  it('keeps the notice without a skeleton until a retry leads to the project', async () => {
    silenceProvokedErrors('The API answered with status 500')
    const { clock, invitation, project } = openHeldLink()
    await invitation.asked()
    invitation.answer(failure())
    const notice = await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })
    await userEvent.setup({ advanceTimers: clock.pass }).click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(invitation.count()).toBe(2))
    invitation.answer(gone())
    await project.asked()
    await clock.pass(2000)
    expect(document.contains(notice)).toBe(true)
    expect(skeleton()).toBeNull()
    project.answer(movedAnswer())
    await projectTitle()
  })

  it('shows no second skeleton when a page that had one learns later that the gathering moved', async () => {
    const { clock, invitation, project, queryClient } = openHeldLink()
    await invitation.asked()
    await clock.pass(1000)
    invitation.answer(HttpResponse.json(page))
    await clock.pass(500)
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    const seen = recordMain()
    const reload = act(() => queryClient.refetchQueries({ queryKey: invitationQueryKey(secret) }))
    await waitFor(() => expect(invitation.count()).toBe(2))
    invitation.answer(gone())
    await project.asked()
    project.answer(movedAnswer())
    await reload
    await projectTitle()
    expect(seen).not.toContain('skeleton')
    expect(loadingRegion().textContent).toBe('')
  })

  it('takes a shown gathering away when its link stops working and the project fails to load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    const { invitation, project, queryClient } = openHeldLink()
    await invitation.asked()
    invitation.answer(HttpResponse.json(page))
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    const reload = act(() => queryClient.refetchQueries({ queryKey: invitationQueryKey(secret) }))
    await waitFor(() => expect(invitation.count()).toBe(2))
    invitation.answer(gone())
    await project.asked()
    project.answer(failure())
    await reload
    expect(await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })).toBeTruthy()
    expect(mainText()).not.toContain('Rehearsal weekend')
    expect(project.count()).toBe(1)
  })

  it('keeps the notice after "Try again" until the code of the project page has arrived', async () => {
    silenceProvokedErrors('The API answered with status 500')
    const { clock, invitation, project, queryClient, router } = openHeldLink()
    await invitation.asked()
    invitation.answer(HttpResponse.json(page))
    await screen.findByRole('heading', { level: 1, name: 'Rehearsal weekend' })
    const reload = act(() => queryClient.refetchQueries({ queryKey: invitationQueryKey(secret) }))
    await waitFor(() => expect(invitation.count()).toBe(2))
    invitation.answer(gone())
    await project.asked()
    project.answer(failure())
    await reload
    const notice = await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })
    const code = holdProjectCode(router)
    const seen = recordMain()
    await userEvent.setup({ advanceTimers: clock.pass }).click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(project.count()).toBe(2))
    project.answer(movedAnswer())
    await code.asked()
    await clock.pass(2000)
    expect(document.contains(notice)).toBe(true)
    expect(screen.getByRole('main').childElementCount).toBeGreaterThan(0)
    expect(seen).not.toContain('empty')
    expect(router.state.location.pathname).toBe('/invitation')
    await code.arrive()
    await projectTitle()
    expect(router.state.location.pathname).toBe('/project')
  })

  it('keeps the page of an invalid link until the code of the project page has arrived', async () => {
    const { clock, invitation, project, queryClient, router } = openHeldLink()
    await invitation.asked()
    invitation.answer(gone())
    await project.asked()
    project.answer(gone())
    const invalid = await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })
    const code = holdProjectCode(router)
    const seen = recordMain()
    const reload = act(() => queryClient.refetchQueries({ queryKey: projectQueryKey(secret) }))
    await waitFor(() => expect(project.count()).toBe(2))
    project.answer(movedAnswer())
    await code.asked()
    await clock.pass(2000)
    expect(document.contains(invalid)).toBe(true)
    expect(seen).not.toContain('empty')
    expect(router.state.location.pathname).toBe('/invitation')
    await code.arrive()
    await reload
    await projectTitle()
    expect(router.state.location.pathname).toBe('/project')
  })
})
