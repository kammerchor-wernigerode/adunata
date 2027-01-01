// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getLegalLinksMockHandler } from '@/api/generated/api.msw'
import type { ProjectPage, ProjectPageGathering, ResponseValues } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { failure, gone, refusal } from '@/testing/answers'
import { loadingRegion, pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { lastStateText, lastStateWarnings, retryIn } from '@/testing/lastState'
import { plain } from '@/testing/plain'
import { setupApiServer } from '@/testing/server'
import { renderInBrowser } from '@/testing/browserHistory'
import { isLocked, showSignsAtOnce, spinningControls } from '@/testing/signs'
import { stopClock } from '@/testing/stoppedClock'

const server = setupApiServer()
const secret = 'e'.repeat(64)
const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

afterEach(() => window.history.replaceState(null, '', '/'))

const yes: ResponseValues = { status: 'accepted', arrival: null, departure: null, beds: 'none', bedCount: null, car: 'none', freeSeats: null, comment: null }
const no: ResponseValues = { status: 'declined', arrival: null, departure: null, beds: null, bedCount: null, car: null, freeSeats: null, comment: null }

function gathering(id: number, overrides: Partial<ProjectPageGathering> = {}): ProjectPageGathering {
  const month = String(2 + id).padStart(2, '0')
  return {
    id,
    title: `Probe ${id}`,
    places: ['Drübeck'],
    placesProbable: false,
    daysProbable: false,
    start: { date: `2027-${month}-12` },
    end: { date: `2027-${month}-14` },
    lastDayToAnswer: null,
    state: 'open',
    otherProjects: [],
    response: null,
    attendees: null,
    calendar: false,
    ...overrides,
  }
}

const asked: ProjectPage = {
  name: 'Weihnachtsoratorium',
  description: null,
  firstName: 'Clara',
  inLineUp: false,
  instanceTimeZone: 'Europe/Berlin',
  gatherings: [gathering(1), gathering(2), gathering(3), gathering(4)],
}

const attendees = { coming: [{ name: 'Anna Becker', status: 'accepted' as const }], declined: 1, pending: 2 }

function lineUp(gatherings: ProjectPageGathering[]): ProjectPage {
  return { ...asked, firstName: 'Ben', inLineUp: true, gatherings }
}

function openLink(answer: (request: Request) => Response, contactMail?: string) {
  const requests: Request[] = []
  server.use(
    getLegalLinksMockHandler({ contactMail }),
    http.get('*/api/session', () => new HttpResponse(null, { status: 401 })),
    http.get('*/api/project', ({ request }) => {
      requests.push(request)
      return answer(request)
    }),
  )
  window.history.replaceState(null, '', `/project#${secret}`)
  return { requests, ...renderApp('/project') }
}

/** Serves the page and lets each save replace the response of its gathering as the server would, joining the line-up on a first Yes or Maybe. */
function serveSaves(initial: ProjectPage) {
  let current = initial
  const saves: { id: string; body: ResponseValues; authorization: string | null }[] = []
  const rendered = openLink(() => HttpResponse.json(current))
  server.use(
    http.put('*/api/project/gatherings/:id/response', async ({ params, request }) => {
      const body = (await request.json()) as ResponseValues
      saves.push({ id: String(params.id), body, authorization: request.headers.get('authorization') })
      const stored = { ...body, comment: body.comment ?? null }
      current = {
        ...current,
        inLineUp: current.inLineUp || body.status !== 'declined',
        gatherings: current.gatherings.map((entry) => (String(entry.id) === params.id ? Object.assign(structuredClone(entry), { response: stored }) : entry)),
      }
      return HttpResponse.json(stored)
    }),
  )
  return { ...rendered, saves }
}

async function card(title: string) {
  return screen.findByRole('region', { name: title })
}

function calendarButton() {
  return screen.getByRole('button', { name: 'Add to calendar' })
}

function openFragment(target: string) {
  return act(async () => {
    window.location.hash = target
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

function openFragmentInBrowser(target: string) {
  return act(async () => {
    const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }))
    window.location.hash = target
    await changed
  })
}

async function openHeldLink() {
  const clock = stopClock()
  const project = heldRequest('*/api/project')
  const legalLinks = heldRequest('*/api/legal-links')
  server.use(
    http.get('*/api/session', () => new HttpResponse(null, { status: 401 })),
    project.handler,
    legalLinks.handler,
  )
  renderInBrowser(`/project#${secret}`)
  await project.asked()
  await legalLinks.asked()
  return { clock, project, legalLinks }
}

function skeleton() {
  return document.querySelector('main [data-slot="skeleton-frame"]')
}

function projectTitle() {
  return screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
}

function contactLink() {
  return screen.queryByRole('link', { name: 'orga@example.org' })
}

function withContact() {
  return HttpResponse.json({ contactMail: 'orga@example.org' })
}

function ofLineUp() {
  return HttpResponse.json(lineUp([gathering(1)]))
}

describe('page of a project', () => {
  it('names the project, its span and its gatherings and sends the secret only in the Authorization header', async () => {
    const { requests, container } = openLink(() => HttpResponse.json(asked))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    expect(heading.nextElementSibling?.textContent).toMatch(/^Fri, March 12.*June 14, 2027, 4 gatherings$/)
    await waitFor(() => expect(document.title).toBe('Weihnachtsoratorium · Adunata'))
    expect(requests[0]!.url).not.toContain(secret)
    expect(requests[0]!.headers.get('authorization')).toBe(`Bearer ${secret}`)
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('tells an asked member what a Yes or Maybe does without asking for consent', async () => {
    openLink(() => HttpResponse.json(asked), 'orga@example.org')
    expect(
      await screen.findByText('Hello Clara, if you answer Yes or Maybe for a gathering, you join the line-up of the project. If you do not take part, there is nothing to do.'),
    ).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByText(/tentative/i)).toBeNull()
    expect(deutsch('project-link-asked', { firstName: 'Clara' })).toBe(
      'Hallo Clara, sagst du ein Treffen mit Ja oder Vielleicht zu, wirkst du im Projekt mit. Wirkst du nicht mit, musst du nichts tun.',
    )
  })

  it('tells a member of the line-up how to step back and names the contact address', async () => {
    openLink(() => HttpResponse.json(lineUp(asked.gatherings)), 'orga@example.org')
    const paragraph = await screen.findByText(
      'Hello Ben, you are in the line-up of this project. If you cannot take part after all, decline the gatherings and speak with the people who plan the project.',
    )
    const contact = await screen.findByRole('link', { name: 'orga@example.org' })
    expect(contact.closest('p')!.textContent).toBe('You can also write to orga@example.org.')
    expect(paragraph.nextElementSibling).toBe(contact.closest('p'))
    expect(deutsch('project-link-line-up', { firstName: 'Ben' })).toBe(
      'Hallo Ben, du wirkst im Projekt mit. Kannst du doch nicht, sag die Treffen ab und sprich mit den Leuten, die das Projekt planen.',
    )
  })

  it('counts the answered open gatherings and leaves the line out with one', async () => {
    openLink(() =>
      HttpResponse.json({
        ...asked,
        gatherings: [gathering(1, { response: no }), gathering(2, { response: yes }), gathering(3), gathering(4), gathering(5, { state: 'cancelled' })],
      }),
    )
    const line = await screen.findByText('2 of 4 gatherings answered')
    expect(line.getAttribute('role')).toBe('status')
    expect(deutsch('project-link-answered', { answered: 2, total: 4 })).toBe('2 von 4 Treffen beantwortet')
  })

  it('has no status line with one open gathering', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1)] }))
    await card('Probe 1')
    expect(screen.queryByText(/gatherings answered/)).toBeNull()
    expect(screen.getByRole('heading', { level: 1 }).nextElementSibling?.textContent).toMatch(/, 1 gathering$/)
  })

  it('shortens a long description until the member asks for all of it', async () => {
    openLink(() => HttpResponse.json({ ...asked, description: 'x'.repeat(2000) }))
    await userEvent.click(await screen.findByRole('button', { name: 'Read more' }))
    expect(screen.queryByRole('button', { name: 'Read more' })).toBeNull()
  })

  it('folds the past gatherings with the own answer', async () => {
    openLink(() =>
      HttpResponse.json({
        ...asked,
        gatherings: [gathering(1, { state: 'ended', response: no }), gathering(2, { state: 'ended' }), gathering(3)],
      }),
    )
    const trigger = await screen.findByRole('button', { name: 'Past (2)' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('region', { name: 'Probe 1' })).toBeNull()
    await userEvent.click(trigger)
    const items = within(trigger.closest('section')!).getAllByRole('listitem')
    expect(items.map((item) => item.lastElementChild?.textContent)).toEqual(['Your response: No', 'No response'])
    expect(within(items[0]!).queryByRole('radio')).toBeNull()
    expect(deutsch('project-link-past', { count: 2 })).toBe('Vorbei (2)')
    expect(deutsch('project-link-no-response')).toBe('Keine Antwort')
  })

  it('says that a project without a gathering has none ahead', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [] }))
    expect(await screen.findByText('No upcoming gatherings.')).toBeTruthy()
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('shows only the folded gatherings when all of them have ended', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1, { state: 'ended' })] }))
    expect(await screen.findByRole('button', { name: 'Past (1)' })).toBeTruthy()
    expect(screen.queryByText('No upcoming gatherings.')).toBeNull()
  })

  it('has no past section without a past gathering', async () => {
    openLink(() => HttpResponse.json(asked))
    await card('Probe 1')
    expect(screen.queryByRole('button', { name: /^Past/ })).toBeNull()
  })

  it('says in a status that a gathering reached through its old link now belongs to the project', async () => {
    openLink(() => HttpResponse.json({ ...asked, movedGathering: 'Adventssingen' }))
    const notice = await screen.findByText('Adventssingen now belongs to Weihnachtsoratorium.')
    expect(notice.tagName).toBe('P')
    expect(notice.closest('[role="status"]')).toBeTruthy()
    expect(notice.closest('[role="alert"]')).toBeNull()
    expect(notice.parentElement?.classList).toContain('border')
    expect(notice.parentElement?.classList).toContain('border-foreground')
    expect(deutsch('project-moved-gathering', { title: 'Adventssingen', name: 'Weihnachtsoratorium' })).toBe('Adventssingen gehört jetzt zum Projekt Weihnachtsoratorium.')
  })

  it('has no notice when the link is the link of the project', async () => {
    openLink(() => HttpResponse.json({ ...asked, movedGathering: null }))
    await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    expect(screen.queryByText(/now belongs to/)).toBeNull()
  })

  it('shows one page for an invalid link that names no project', async () => {
    const { container } = openLink(() => new HttpResponse(null, { status: 404 }), 'orga@example.org')
    const heading = await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })
    const section = heading.closest('section')!
    expect(
      within(section).getByText(
        'You did nothing wrong. The link may have been replaced by a newer one. Look for the newest mail about this project. If you find none, ask the people who plan the project for a new link.',
      ),
    ).toBeTruthy()
    expect((await within(section).findByRole('link', { name: 'orga@example.org' })).closest('p')!.textContent).toBe('You can also write to orga@example.org.')
    expect(screen.queryByText(/Weihnachtsoratorium|Clara/)).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-link-invalid')).toBe(
      'Du hast nichts falsch gemacht. Vielleicht wurde der Link durch einen neueren ersetzt. Sieh nach der neuesten Mail zu diesem Projekt. Findest du keine, bitte die Leute, die das Projekt planen, um einen neuen Link.',
    )
  })

  it('shows the page of an invalid link without a secret', async () => {
    server.use(getLegalLinksMockHandler({}), http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
    renderApp('/project')
    expect(await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })).toBeTruthy()
  })

  it('shows the error of the route when the page does not load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    openLink(() => new HttpResponse(null, { status: 500 }))
    expect(await screen.findByRole('heading', { level: 1, name: 'The page is not loading right now' })).toBeTruthy()
  })
})

describe('card of a gathering', () => {
  it('shows place, month, title, days and deadline and asks for the status by a named choice', async () => {
    const { container, switchTo } = openLink(() =>
      HttpResponse.json({ ...asked, gatherings: [gathering(1, { lastDayToAnswer: '2027-03-01', otherProjects: ['Passion'] })] }),
    )
    const region = await card('Probe 1')
    expect(region.tagName).toBe('SECTION')
    expect(within(region).getByText('Drübeck, March 2027')).toBeTruthy()
    expect(within(region).getByRole('heading', { level: 2, name: 'Probe 1' })).toBeTruthy()
    expect(within(region).getByRole('img', { name: /March/ })).toBeTruthy()
    const alsoIn = within(region).getByText('also in Passion')
    expect(within(region).getByText('Please answer by the end of Mar 1, 2027.')).toBeTruthy()
    const choice = within(region).getByRole('radiogroup', { name: 'Are you coming to Probe 1?' })
    expect(within(choice).getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['Yes', 'Maybe', 'No'])
    expect(screen.queryByRole('heading', { name: 'Are you coming to Probe 1?' })).toBeNull()
    expect(within(region).queryByRole('button', { name: 'Save response' })).toBeNull()
    expect(within(region).queryByText('Other invited members see your name and whether you come.')).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-link-question', { title: 'Probe' })).toBe('Kommst du zum Treffen Probe?')
    switchTo('de')
    expect(alsoIn.textContent).toBe('auch im Projekt Passion')
  })

  it('names two other projects of a gathering in German', async () => {
    const { switchTo } = openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1, { otherProjects: ['Johannes', 'Passion'] })] }))
    const alsoIn = within(await card('Probe 1')).getByText('also in Johannes and Passion')
    switchTo('de')
    expect(alsoIn.textContent).toBe('auch in den Projekten Johannes und Passion')
  })

  it('says that the place of a gathering without one follows', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1, { places: [] })] }))
    expect(within(await card('Probe 1')).getByText('Place to follow, March 2027')).toBeTruthy()
  })

  it('reveals the whole form for Yes and only the comment for No without moving the focus', async () => {
    openLink(() => HttpResponse.json(asked))
    const first = await card('Probe 1')
    const second = await card('Probe 2')
    const yesOption = within(first).getByRole('radio', { name: 'Yes' })
    await userEvent.click(yesOption)
    expect(document.activeElement).toBe(yesOption)
    expect(within(first).getByRole('radio', { name: /The whole time/ }).getAttribute('aria-checked')).toBe('true')
    expect(within(first).getByText('Overnight stay')).toBeTruthy()
    expect(within(first).getAllByRole('radio', { name: /car|ride/i })).toHaveLength(3)
    expect(within(first).getByLabelText('Comment (optional)')).toBeTruthy()
    expect(within(first).getByRole('button', { name: 'Save response' }).previousElementSibling?.textContent).toBe('Other invited members see your name and whether you come.')
    await userEvent.click(within(second).getByRole('radio', { name: 'No' }))
    expect(within(second).getByLabelText('Comment (optional)')).toBeTruthy()
    expect(within(second).queryByText('Overnight stay')).toBeNull()
    expect(within(second).queryByText('When are you there?')).toBeNull()
    expect(within(second).getByRole('button', { name: 'Save response' })).toBeTruthy()
  })

  it('shows a saved Yes of a member of the line-up with calendar and who comes', async () => {
    openLink(() => HttpResponse.json(lineUp([gathering(1, { response: yes, calendar: true, attendees })])))
    const region = await card('Probe 1')
    expect(within(region).getByText('Your response: Yes, without a car')).toBeTruthy()
    expect(within(region).getByRole('button', { name: 'Change response' })).toBeTruthy()
    expect(within(region).getByRole('button', { name: 'Add to calendar' })).toBeTruthy()
    const who = within(region).getByRole('button', { name: 'Who is coming' })
    expect(who.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(who)
    expect(within(region).getByRole('heading', { level: 3, name: 'Coming (1)' })).toBeTruthy()
    expect(within(region).getByText('Anna Becker')).toBeTruthy()
    expect(deutsch('attendees-heading')).toBe('Wer kommt')
  })

  it('shows a saved No of an asked member without calendar and who comes', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1, { response: no })] }))
    const region = await card('Probe 1')
    expect(within(region).getByText('Your response: No')).toBeTruthy()
    expect(within(region).getByRole('button', { name: 'Change response' })).toBeTruthy()
    expect(within(region).queryByRole('button', { name: 'Add to calendar' })).toBeNull()
    expect(within(region).queryByRole('button', { name: 'Who is coming' })).toBeNull()
  })

  it('says on the card of the first Yes that the member is now in the line-up and moves the focus there', async () => {
    const { saves } = serveSaves(asked)
    const third = await card('Probe 3')
    await userEvent.click(within(third).getByRole('radio', { name: 'Yes' }))
    await userEvent.click(within(third).getByRole('radio', { name: 'Neither' }))
    await userEvent.click(within(third).getByRole('radio', { name: 'No car' }))
    await userEvent.click(within(third).getByRole('button', { name: 'Save response' }))
    const summary = await within(third).findByText('Your response: Yes, without a car. With it you are now in the line-up.')
    await waitFor(() => expect(document.activeElement).toBe(summary))
    expect(summary.getAttribute('tabindex')).toBe('-1')
    expect(await screen.findByText(/^Hello Clara, you are in the line-up of this project\./)).toBeTruthy()
    expect(saves).toEqual([{ id: '3', body: { ...yes, comment: null }, authorization: `Bearer ${secret}` }])
    expect(deutsch('project-link-joined', { answer: 'Ja, ohne Auto' })).toBe('Deine Antwort: Ja, ohne Auto. Damit wirkst du jetzt mit.')
  })

  it('puts the focus on the chosen option when the member changes a response', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1, { response: no })] }))
    const region = await card('Probe 1')
    await userEvent.click(within(region).getByRole('button', { name: 'Change response' }))
    const chosen = within(region).getByRole('radio', { name: 'No' })
    expect(chosen.getAttribute('aria-checked')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(chosen))
  })

  it('tells an asked member that the deadline has passed and offers no choice', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1, { state: 'deadlinePassed', lastDayToAnswer: '2027-03-01' })] }))
    const region = await card('Probe 1')
    expect(within(region).getByText('The deadline has passed')).toBeTruthy()
    expect(within(region).getByText('Responses were possible until the end of Mar 1, 2027.')).toBeTruthy()
    expect(within(region).queryByRole('radio')).toBeNull()
    expect(within(region).queryByRole('button')).toBeNull()
  })

  it('lets a member of the line-up only decline after the deadline', async () => {
    openLink(() => HttpResponse.json(lineUp([gathering(1, { state: 'deadlinePassed', lastDayToAnswer: '2027-03-01' })])))
    const region = await card('Probe 1')
    expect(within(region).getByText('The deadline has passed')).toBeTruthy()
    expect(within(region).getByText('Responses were possible until the end of Mar 1, 2027.')).toBeTruthy()
    expect(within(region).getByRole('button', { name: 'I decline' })).toBeTruthy()
    expect(within(region).queryByRole('radio')).toBeNull()
  })

  it('shows a begun gathering with the stored response and no form', async () => {
    openLink(() => HttpResponse.json(lineUp([gathering(1, { state: 'begun', response: yes })])))
    const region = await card('Probe 1')
    expect(within(region).getByText('The gathering has begun')).toBeTruthy()
    expect(within(region).getByText('Your response can no longer change here. Speak with the people who plan the gathering.')).toBeTruthy()
    expect(within(region).getByText('Your response: Yes, without a car')).toBeTruthy()
    expect(within(region).queryByRole('radio')).toBeNull()
  })

  it('offers the calendar file in every state in which the server offers it', async () => {
    openLink(() =>
      HttpResponse.json(
        lineUp([
          gathering(1, { state: 'deadlinePassed', lastDayToAnswer: '2027-03-01', response: yes, calendar: true }),
          gathering(2, { state: 'begun', response: yes, calendar: true }),
          gathering(3, { state: 'cancelled', response: yes, calendar: true }),
          gathering(4, { state: 'begun', response: no, calendar: false }),
        ]),
      ),
    )
    for (const title of ['Probe 1', 'Probe 2', 'Probe 3']) {
      expect(within(await card(title)).getByRole('button', { name: 'Add to calendar' })).toBeTruthy()
    }
    expect(within(await card('Probe 4')).queryByRole('button', { name: 'Add to calendar' })).toBeNull()
  })

  it('keeps a cancelled gathering in its place as a flat card without a choice', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1), gathering(2, { state: 'cancelled' }), gathering(3)] }))
    await card('Probe 3')
    const regions = screen.getAllByRole('region', { name: /^Probe \d$/ })
    expect(regions.map((region) => within(region).getByRole('heading', { level: 2 }).textContent)).toEqual(['Probe 1', 'Probe 2', 'Probe 3'])
    expect(within(regions[1]!).getByText('This gathering is cancelled.')).toBeTruthy()
    expect(within(regions[1]!).queryByRole('radio')).toBeNull()
  })

  it('shows a failed save in the alert region of the card and keeps every value', async () => {
    openLink(() => HttpResponse.json(asked))
    server.use(http.put('*/api/project/gatherings/:id/response', () => new HttpResponse(null, { status: 500 })))
    const region = await card('Probe 1')
    await userEvent.click(within(region).getByRole('radio', { name: 'No' }))
    const alert = within(region).getByRole('alert')
    expect(alert.textContent).toBe('')
    await userEvent.type(within(region).getByLabelText('Comment (optional)'), 'Bin im Urlaub')
    await userEvent.click(within(region).getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(alert.textContent).toBe('The server did not answer. Try again in a moment.'))
    expect(within(region).getByRole('radio', { name: 'No' }).getAttribute('aria-checked')).toBe('true')
    expect(within(region).getByLabelText<HTMLTextAreaElement>('Comment (optional)').value).toBe('Bin im Urlaub')
  })

  it('explains on the card that the link no longer opens the gathering and still saves the other card', async () => {
    const { saves } = serveSaves(asked)
    server.use(http.put('*/api/project/gatherings/1/response', gone))
    const region = await card('Probe 1')
    await userEvent.click(within(region).getByRole('radio', { name: 'No' }))
    await userEvent.click(within(region).getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(within(region).getByRole('alert').textContent).toBe('You can no longer answer for this gathering through this link. Look for a newer mail. If you find none, ask the people who plan the gathering.'))
    expect(within(region).getByRole('radio', { name: 'No' }).getAttribute('aria-checked')).toBe('true')
    const other = await card('Probe 2')
    await userEvent.click(within(other).getByRole('radio', { name: 'No' }))
    await userEvent.click(within(other).getByRole('button', { name: 'Save response' }))
    expect(await within(other).findByText('Your response: No')).toBeTruthy()
    expect(saves.map(({ id }) => id)).toEqual(['2'])
  })

  it('names a deadline that passed meanwhile to an asked member without mentioning a decline', async () => {
    openLink(() => HttpResponse.json(asked))
    server.use(http.put('*/api/project/gatherings/1/response', () => refusal('gathering', 'deadlinePassed')))
    const region = await card('Probe 1')
    await userEvent.click(within(region).getByRole('radio', { name: 'No' }))
    await userEvent.click(within(region).getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(within(region).getByRole('alert').textContent).toBe('The deadline for responses has passed in the meantime.'))
  })

  it('returns the focus to "Save response" of the card after a failed save', async () => {
    openLink(() => HttpResponse.json(asked))
    server.use(http.put('*/api/project/gatherings/:id/response', () => new HttpResponse(null, { status: 500 })))
    const region = await card('Probe 1')
    await userEvent.click(within(region).getByRole('radio', { name: 'No' }))
    const save = within(region).getByRole<HTMLButtonElement>('button', { name: 'Save response' })
    await pressWithFocusOnBody(save)
    await waitFor(() => expect(within(region).getByRole('alert').textContent).toBe('The server did not answer. Try again in a moment.'))
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('leaves the focus in another card when a save fails after the member moved on', async () => {
    const pending: (() => void)[] = []
    openLink(() => HttpResponse.json(asked))
    server.use(
      http.put('*/api/project/gatherings/:id/response', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return new HttpResponse(null, { status: 500 })
      }),
    )
    const first = await card('Probe 1')
    const second = await card('Probe 2')
    await userEvent.click(within(first).getByRole('radio', { name: 'No' }))
    await userEvent.click(within(second).getByRole('radio', { name: 'No' }))
    const save = within(first).getByRole<HTMLButtonElement>('button', { name: 'Save response' })
    await userEvent.click(save)
    await waitFor(() => expect(pending).toHaveLength(1))
    const comment = within(second).getByLabelText('Comment (optional)')
    await userEvent.click(comment)
    pending[0]!()
    await waitFor(() => expect(within(first).getByRole('alert').textContent).toBe('The server did not answer. Try again in a moment.'))
    await waitFor(() => expect(isLocked(save)).toBe(false))
    expect(document.activeElement).toBe(comment)
  })

  it('keeps the entries of one card when another card saves', async () => {
    const { saves } = serveSaves(asked)
    const first = await card('Probe 1')
    const second = await card('Probe 2')
    await userEvent.click(within(first).getByRole('radio', { name: 'Yes' }))
    await userEvent.type(within(first).getByLabelText('Comment (optional)'), 'Komme später')
    await userEvent.click(within(second).getByRole('radio', { name: 'No' }))
    await userEvent.click(within(second).getByRole('button', { name: 'Save response' }))
    expect(await within(second).findByText('Your response: No')).toBeTruthy()
    expect(within(first).getByRole('radio', { name: 'Yes' }).getAttribute('aria-checked')).toBe('true')
    expect(within(first).getByLabelText<HTMLTextAreaElement>('Comment (optional)').value).toBe('Komme später')
    expect(saves.map((save) => save.id)).toEqual(['2'])
    expect(screen.getByText(/^Hello Clara, if you answer Yes or Maybe/)).toBeTruthy()
  })

  it('offers who comes to a member of the line-up in every state that has it and the calendar while changing', async () => {
    openLink(() =>
      HttpResponse.json(
        lineUp([
          gathering(1, { response: yes, calendar: true, attendees }),
          gathering(2, { state: 'deadlinePassed', lastDayToAnswer: '2027-03-01', attendees }),
          gathering(3, { state: 'begun', attendees }),
          gathering(4, { attendees: { coming: [{ name: 'Anna Becker', status: 'accepted' }, { name: 'Anna Becker', status: 'accepted' }], declined: 0, pending: 0 } }),
        ]),
      ),
    )
    for (const title of ['Probe 1', 'Probe 2', 'Probe 3', 'Probe 4']) {
      expect(within(await card(title)).getByRole('button', { name: 'Who is coming' })).toBeTruthy()
    }
    const fourth = await card('Probe 4')
    await userEvent.click(within(fourth).getByRole('button', { name: 'Who is coming' }))
    expect(within(fourth).getAllByText('Anna Becker')).toHaveLength(2)
    const first = await card('Probe 1')
    await userEvent.click(within(first).getByRole('button', { name: 'Change response' }))
    expect(within(first).getByRole('radiogroup', { name: 'Are you coming to Probe 1?' })).toBeTruthy()
    expect(within(first).getByRole('button', { name: 'Add to calendar' })).toBeTruthy()
  })

  it('keeps the cards and their drafts when the page fails to reload after a save', async () => {
    let loads = 0
    openLink(() => {
      loads += 1
      return loads === 1 ? HttpResponse.json(asked) : new HttpResponse(null, { status: 500 })
    })
    server.use(http.put('*/api/project/gatherings/:id/response', async ({ request }) => HttpResponse.json(await request.json())))
    const first = await card('Probe 1')
    const second = await card('Probe 2')
    await userEvent.click(within(first).getByRole('radio', { name: 'No' }))
    await userEvent.type(within(first).getByLabelText('Comment (optional)'), 'Bin im Urlaub')
    await userEvent.click(within(second).getByRole('radio', { name: 'No' }))
    await userEvent.click(within(second).getByRole('button', { name: 'Save response' }))
    await waitFor(() => expect(within(first).getByText(lastStateText)).toBeTruthy())
    const [above] = lastStateWarnings()
    expect(above!.compareDocumentPosition(document.querySelector('main section')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(retryIn(above!)).toBeTruthy()
    const below = within(first).getByText(lastStateText).closest<HTMLElement>('[data-slot="alert"]')!
    expect(below.getAttribute('data-variant')).toBe('warning')
    expect(within(first).getByRole('button', { name: 'Save response' }).compareDocumentPosition(below) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(below).queryByRole('button')).toBeNull()
    expect(below.closest('[role="alert"], [role="status"]')).toBeNull()
    expect(within(first).getByLabelText<HTMLTextAreaElement>('Comment (optional)').value).toBe('Bin im Urlaub')
    expect(screen.getByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })).toBeTruthy()
  })

  it('saves the calendar file of one gathering through the link to the project', async () => {
    const downloads: Request[] = []
    server.use(
      http.get('*/api/project/gatherings/1/calendar', ({ request }) => {
        downloads.push(request)
        return new HttpResponse('BEGIN:VCALENDAR\r\n', { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } })
      }),
    )
    Object.assign(URL, { createObjectURL: vi.fn<() => string>(() => 'blob:calendar'), revokeObjectURL: vi.fn<() => void>() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    openLink(() => HttpResponse.json(lineUp([gathering(1, { response: yes, calendar: true })])))
    await userEvent.click(within(await card('Probe 1')).getByRole('button', { name: 'Add to calendar' }))
    await waitFor(() => expect(click).toHaveBeenCalled())
    click.mockRestore()
    expect(downloads[0]!.headers.get('authorization')).toBe(`Bearer ${secret}`)
  })
})

describe('times of a gathering on the page of a project', () => {
  const times = { start: { dateTime: '2027-03-12T18:00:00+01:00', timeZone: 'Europe/Berlin' }, end: { dateTime: '2027-03-14T15:00:00+01:00', timeZone: 'Europe/Berlin' } }

  it('stand below the day strip of its card, and the span of the project stays days', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1, times)] }))
    const strip = within(await card('Probe 1')).getByRole('img', { name: /March 12/ })
    expect(plain(strip.parentElement!.nextElementSibling?.textContent)).toBe('Fri 18:00 to Sun 15:00')
    expect(plain(screen.getByRole('heading', { level: 1 }).nextElementSibling?.textContent)).toBe('Fri, March 12 – Sun, March 14, 2027, 1 gathering')
  })

  it('stand in the short form in the line of a past gathering', async () => {
    openLink(() => HttpResponse.json(lineUp([gathering(1, { ...times, state: 'ended' }), gathering(2, { state: 'ended' })])))
    await userEvent.click(await screen.findByRole('button', { name: 'Past (2)' }))
    expect(screen.getAllByText(/2027$|15:00$/).map((line) => plain(line.textContent))).toEqual(expect.arrayContaining(['Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00', 'Mon, April 12 – Wed, April 14, 2027']))
  })
})

describe('days and places that are not fixed yet on the page of a project', () => {
  const marks = { places: ['Harz'], placesProbable: true, daysProbable: true }

  it('stand in the card, and the span of the project carries no mark', async () => {
    openLink(() => HttpResponse.json({ ...asked, gatherings: [gathering(1, marks)] }))
    const shown = within(await card('Probe 1'))
    expect(shown.getByText('March 2027, probably Harz')).toBeTruthy()
    expect(plain(shown.getByRole('img', { name: /March 12/ }).parentElement!.nextElementSibling?.textContent)).toBe('Probably March 12 to 14')
    expect(plain(screen.getByRole('heading', { level: 1 }).nextElementSibling?.textContent)).toBe('Fri, March 12 – Sun, March 14, 2027, 1 gathering')
  })

  it('stand in the line of a past gathering', async () => {
    openLink(() => HttpResponse.json(lineUp([gathering(1, { ...marks, state: 'ended' })])))
    await userEvent.click(await screen.findByRole('button', { name: 'Past (1)' }))
    expect(plain(screen.getByText(/^Probably/).textContent)).toBe('Probably Fri, March 12 – Sun, March 14, 2027')
  })
})

describe('sign of a running save', () => {
  showSignsAtOnce()

  it('locks only the card whose response is saved', async () => {
    openLink(() => HttpResponse.json(asked))
    const request = heldRequest('*/api/project/gatherings/1/response', 'put')
    server.use(request.handler)
    const first = await card('Probe 1')
    const second = await card('Probe 2')
    await userEvent.click(within(second).getByRole('radio', { name: 'No' }))
    await userEvent.click(within(first).getByRole('radio', { name: 'No' }))
    const save = within(first).getByRole('button', { name: 'Save response' })
    await userEvent.click(save)
    await waitFor(() => expect(spinningControls()).toEqual([save]))
    expect(within(first).getByRole('radio', { name: 'Yes' }).matches(':disabled')).toBe(true)
    expect(within(second).getByRole('radio', { name: 'Yes' }).matches(':disabled')).toBe(false)
    const other = within(second).getByRole('button', { name: 'Save response' })
    expect([other.matches(':disabled'), isLocked(other)]).toEqual([false, false])
    await request.asked()
    request.answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(spinningControls()).toEqual([]))
  })

  it('stays on "Add to calendar" when "Change response" moves the button, and a second press sends nothing', async () => {
    const request = heldRequest('*/api/project/gatherings/1/calendar')
    server.use(request.handler)
    openLink(() => HttpResponse.json(lineUp([gathering(1, { response: yes, calendar: true })])))
    const region = within(await card('Probe 1'))
    const calendar = () => region.getByRole('button', { name: 'Add to calendar' })
    await userEvent.click(calendar())
    await waitFor(() => expect(spinningControls()).toEqual([calendar()]))
    await userEvent.click(region.getByRole('button', { name: 'Change response' }))
    expect(spinningControls()).toEqual([calendar()])
    expect(isLocked(calendar())).toBe(true)
    await userEvent.click(calendar())
    await request.asked()
    request.answer(new HttpResponse(null, { status: 500 }))
    expect((await region.findByText('The server did not answer. Try again in a moment.')).closest('[role="alert"]')).toBeTruthy()
    expect(request.count()).toBe(1)
  })

  it('keeps the button locked after a return from another personal link while the download still runs', async () => {
    const request = heldRequest('*/api/project/gatherings/1/calendar')
    server.use(request.handler)
    openLink(({ headers }) => HttpResponse.json({ ...lineUp([gathering(1, { response: yes, calendar: true })]), firstName: headers.get('authorization') === `Bearer ${secret}` ? 'Ben' : 'Paul' }))
    await card('Probe 1')
    await userEvent.click(calendarButton())
    await request.asked()
    await openFragment('f'.repeat(64))
    await screen.findByText(/Paul/)
    expect(isLocked(calendarButton())).toBe(false)
    await openFragment(secret)
    await screen.findByText(/Ben/)
    expect(isLocked(calendarButton())).toBe(true)
    await userEvent.click(calendarButton())
    request.answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(isLocked(calendarButton())).toBe(false))
    expect(request.count()).toBe(1)
  })
})

describe('wait of the page of a project', () => {
  it('shows an announced skeleton of three cards after the second and remembers nothing on the device', async () => {
    const { clock } = await openHeldLink()
    await clock.pass(999)
    expect(screen.getByRole('main').childElementCount).toBe(0)
    await clock.pass(1)
    const barsOfCards = [...skeleton()!.querySelectorAll('section')].map((section) => section.querySelectorAll('[data-slot="skeleton"]').length)
    expect(barsOfCards).toEqual([2, 6, 6])
    expect(loadingRegion().textContent).toBe('The page is loading.')
    expect(document.activeElement).toBe(document.body)
    expect(Object.keys(localStorage)).toEqual([])
  })

  it('appears together with the contact when the legal links arrive within the second', async () => {
    const { clock, project, legalLinks } = await openHeldLink()
    await clock.pass(300)
    project.answer(ofLineUp())
    await clock.pass(300)
    expect(screen.getByRole('main').childElementCount).toBe(0)
    legalLinks.answer(withContact())
    await projectTitle()
    expect(contactLink()).toBeTruthy()
  })

  it('appears after the second without slow legal links and adds the contact once they arrive', async () => {
    const { clock, project, legalLinks } = await openHeldLink()
    await clock.pass(300)
    project.answer(ofLineUp())
    await clock.pass(699)
    expect(screen.getByRole('main').childElementCount).toBe(0)
    await clock.pass(1)
    expect(skeleton()).toBeNull()
    await projectTitle()
    expect(contactLink()).toBeNull()
    legalLinks.answer(withContact())
    await waitFor(() => expect(contactLink()).toBeTruthy())
  })

  it('replaces a rested skeleton without waiting for the legal links', async () => {
    const { clock, project } = await openHeldLink()
    await clock.pass(1000)
    await clock.pass(500)
    expect(skeleton()).toBeTruthy()
    project.answer(ofLineUp())
    await projectTitle()
    expect(skeleton()).toBeNull()
  })

  it.each([
    { answer: failure, heading: 'The page is not loading right now' },
    { answer: gone, heading: 'This link is not valid' },
  ])('shows "$heading" within the second without waiting for the legal links', async ({ answer, heading }) => {
    silenceProvokedErrors('The API answered with status 500')
    const { clock, project } = await openHeldLink()
    await clock.pass(200)
    project.answer(answer())
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeTruthy()
  })

  it('calls a link without a secret invalid before any time passes', async () => {
    stopClock()
    server.use(
      getLegalLinksMockHandler({}),
      http.get('*/api/session', () => new HttpResponse(null, { status: 401 })),
    )
    renderInBrowser('/project')
    expect(await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })).toBeTruthy()
  })

  it('gives another link in the same tab an empty main area and a second of its own', async () => {
    const { clock, project } = await openHeldLink()
    await clock.pass(1000)
    await clock.pass(500)
    project.answer(ofLineUp())
    await projectTitle()
    await openFragmentInBrowser('d'.repeat(64))
    expect(screen.getByRole('main').childElementCount).toBe(0)
    expect(loadingRegion().textContent).toBe('')
    await clock.pass(999)
    expect(skeleton()).toBeNull()
    await clock.pass(1)
    expect(skeleton()).toBeTruthy()
  })
})
