// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListLineUpMockHandler,
  getListMembersMockHandler,
  getListProjectsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringInput, JoinCheck, JoinCheckInput, JoinedProject, ListedProject } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { storeChoice, storedChoice } from '@/participation/invite/storedChoices'
import { gone, refusal } from '@/testing/answers'
import { followDestination, pressSkipLink, pressWithFocusOnBody, renderApp, violations } from '@/testing/app'
import { breadcrumbs } from '@/testing/breadcrumbs'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, recordRequests, setupApiServer } from '@/testing/server'
import { isLocked } from '@/testing/signs'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const advent: Gathering = {
  id: 1,
  title: 'Adventssingen',
  places: ['Wernigerode'],
  description: null,
  start: { date: '2027-12-06' },
  end: { date: '2027-12-07' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}

function project(id: number, name: string): ListedProject {
  return { id, name, description: null, firstDay: null, lastDay: null, gatheringCount: 0, past: false, activeLineUpCount: 0 }
}

const oratorio = project(1, 'Weihnachtsoratorium')
const passion = project(2, 'Passion')

const leaving = [
  ['Marie', 'Dietrich'],
  ['Ole', 'Engel'],
  ['Jakob', 'Frank'],
  ['Ben', 'Klose'],
  ['Mia', 'Krüger'],
  ['Leon', 'Lange'],
  ['Pia', 'Otto'],
  ['Samuel', 'Pohl'],
  ['Svenja', 'Roth'],
].map(([firstName, lastName]) => ({ firstName: firstName!, lastName: lastName! }))

function joined(changes: Partial<JoinedProject> = {}): JoinedProject {
  return { id: 1, name: 'Weihnachtsoratorium', entering: 18, asked: 9, declined: 4, neverAnswered: 5, fromLineUp: 7, oldLink: true, ...changes }
}

const withResponses: JoinCheck = { invitedCount: 27, projects: [joined()], leaving, confirmation: 'first' }

function signedIn(projects: ListedProject[] = [oratorio, passion], gathering: Gathering = advent, invited = 27) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getListProjectsMockHandler(projects),
    getGetGatheringMockHandler(gathering),
    getGetGatheringCountsMockHandler(pendingInvitations(invited)),
    getListLineUpMockHandler([]),
  )
}

/** Answers each check of the join with the next of the given answers, the last one again once they run out, and returns what each check sent. */
function checking(...answers: (() => Response)[]) {
  const sent: JoinCheckInput[] = []
  server.use(
    http.post('*/api/gatherings/:id/join-check', async ({ request }) => {
      sent.push((await request.json()) as JoinCheckInput)
      return answers[Math.min(sent.length, answers.length) - 1]!()
    }),
  )
  return sent
}

function checked(check: JoinCheck) {
  return () => HttpResponse.json(check)
}

/** Answers each save with the given answer and returns what the form sent. */
function answering(answer: (body: GatheringInput) => Response) {
  const sent: GatheringInput[] = []
  server.use(
    http.put('*/api/gatherings/:id', async ({ request }) => {
      const body = (await request.json()) as GatheringInput
      sent.push(body)
      return answer(body)
    }),
  )
  return sent
}

function storing() {
  return answering((body) => HttpResponse.json({ ...advent, title: body.title, projectIds: body.projectIds ?? [] }))
}

function overviewOfTheGathering() {
  server.use(
    getListInvitationsMockHandler([]),
    getListMembersMockHandler([]),
    getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0 }),
  )
}

function changed() {
  return HttpResponse.json({ errors: [{ field: 'projectIds', code: 'changed' }] }, { status: 422 })
}

function renderEditFormOnTheFirstOfNovember() {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 10, 1, 12))
  onTestFinished(() => {
    vi.useRealTimers()
  })
  return renderApp('/gatherings/1/edit')
}

async function pickDay(label: string, dayOfMonth: string) {
  await userEvent.click(screen.getByLabelText(label))
  const grid = await screen.findByRole('grid', { name: label })
  await userEvent.click(within(grid).getByText(dayOfMonth))
}

/** Ticks the projects by name and chooses "Save". */
async function join(...names: string[]) {
  for (const name of names) await userEvent.click(await screen.findByRole('checkbox', { name }))
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
}

function heldBack(method: 'get' | 'post' | 'put', route: string, answer: () => Response) {
  const pending: (() => void)[] = []
  server.use(
    http[method](route, async () => {
      await new Promise<void>((resolve) => pending.push(resolve))
      return answer()
    }),
  )
  return pending
}

function gatheringsHeldBack() {
  return heldBack('get', '*/api/gatherings', () => HttpResponse.json({ upcoming: [], past: [], projects: [] }))
}

async function leaveForGatherings() {
  await followDestination('Gatherings')
}

async function settledAfter(release: (() => void)[]) {
  for (const answer of release) answer()
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
}

function step() {
  return screen.getByRole('region', { name: 'Check the change' })
}

/** The paragraphs of the step up to the buttons. */
function paragraphs() {
  return [...step().querySelectorAll('p')].map((paragraph) => paragraph.textContent)
}

function bold() {
  return [...step().querySelectorAll('strong')].map((part) => part.textContent)
}

describe('step "Check the change"', () => {
  it('names what the join does to 27 invited members', async () => {
    signedIn()
    checking(checked(withResponses))
    const { container } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    await waitFor(() => expect(document.activeElement).toBe(heading))
    expect(screen.queryByRole('heading', { level: 1, name: 'Edit Adventssingen' })).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull()
    expect(paragraphs()).toEqual([
      'Adventssingen joins Weihnachtsoratorium. For its 27 invited members this then holds:',
      '18 take part in Weihnachtsoratorium, because they accepted or accepted tentatively.',
      '9 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. 4 of them declined, 5 never answered. Their link to Adventssingen then leads to the project.',
      'Marie Dietrich, Ole Engel, Jakob Frank, Ben Klose, Mia Krüger, Leon Lange, Pia Otto, Samuel Pohl, Svenja Roth',
      '7 members of the line-up of Weihnachtsoratorium come to Adventssingen.',
      'This cannot be taken back. If you take the gathering out later, the 9 do not come back.',
    ])
    expect(bold()).toEqual(['18', '9', '7 members of the line-up of Weihnachtsoratorium'])
    expect(within(step()).getByRole('alert').textContent).toBe('')
    expect(within(step()).getByRole('button', { name: 'Save and add to the project' }).getAttribute('data-variant')).toBe('default')
    expect(within(step()).getByRole('button', { name: 'Back to the form' }).getAttribute('data-variant')).toBe('outline')
    expect(within(step()).queryByRole('table')).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('keeps the breadcrumbs of the form', async () => {
    signedIn()
    checking(checked(withResponses))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(breadcrumbs()).toEqual([['Gatherings', '/gatherings'], ['Adventssingen', '/gatherings/1'], ['Edit', null]])
  })

  it('names what the join does to one invited member', async () => {
    signedIn()
    checking(checked({ invitedCount: 1, projects: [joined({ entering: 0, asked: 1, declined: 1, neverAnswered: 0, fromLineUp: 0 })], leaving: [{ firstName: 'Clara', lastName: 'Zeller' }], confirmation: 'one' }))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(paragraphs()).toEqual([
      'Adventssingen joins Weihnachtsoratorium. For its one invited member this then holds:',
      'One member no longer stands at Adventssingen and is asked in Weihnachtsoratorium. They declined. Their link to Adventssingen then leads to the project.',
      'Clara Zeller',
      'This cannot be taken back. If you take the gathering out later, the one member does not come back.',
    ])
    expect(bold()).toEqual(['One member'])
  })

  it('says only that the join cannot be taken back when nobody becomes asked', async () => {
    signedIn()
    checking(checked({ invitedCount: 3, projects: [joined({ entering: 3, asked: 0, declined: 0, neverAnswered: 0, fromLineUp: 1 })], leaving: [], confirmation: 'all' }))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(paragraphs()).toEqual([
      'Adventssingen joins Weihnachtsoratorium. For its 3 invited members this then holds:',
      '3 take part in Weihnachtsoratorium, because they accepted or accepted tentatively.',
      'One member of the line-up of Weihnachtsoratorium comes to Adventssingen.',
      'This cannot be taken back.',
    ])
    expect(bold()).toEqual(['3', 'One member of the line-up of Weihnachtsoratorium'])
  })

  it('leaves out the members of the line-up when nobody comes from it', async () => {
    signedIn()
    checking(checked({ ...withResponses, projects: [joined({ entering: 1, asked: 3, declined: 0, neverAnswered: 3, fromLineUp: 0 })], leaving: leaving.slice(0, 3) }))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(paragraphs()).toEqual([
      'Adventssingen joins Weihnachtsoratorium. For its 27 invited members this then holds:',
      'One member takes part in Weihnachtsoratorium, because they accepted or accepted tentatively.',
      '3 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. They never answered. Their link to Adventssingen then leads to the project.',
      'Marie Dietrich, Ole Engel, Jakob Frank',
      'This cannot be taken back. If you take the gathering out later, the 3 do not come back.',
    ])
  })

  it('shows a block per project in the order of the field and the names once', async () => {
    signedIn()
    const passionJoined = joined({ id: 2, name: 'Passion', entering: 18, fromLineUp: 2, declined: 1, neverAnswered: 8, oldLink: false })
    checking(checked({ ...withResponses, projects: [passionJoined, joined()] }))
    renderApp('/gatherings/1/edit')
    await join('Passion', 'Weihnachtsoratorium')
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(within(step()).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Weihnachtsoratorium', 'Passion'])
    expect(paragraphs()).toEqual([
      'Adventssingen joins Weihnachtsoratorium. For its 27 invited members this then holds:',
      '18 take part in Weihnachtsoratorium, because they accepted or accepted tentatively.',
      '9 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. 4 of them declined, 5 never answered. Their link to Adventssingen then leads to the project.',
      '7 members of the line-up of Weihnachtsoratorium come to Adventssingen.',
      'Adventssingen joins Passion. For its 27 invited members this then holds:',
      '18 take part in Passion, because they accepted or accepted tentatively.',
      '9 no longer stand at Adventssingen and are asked in Passion. One of them declined, 8 never answered.',
      '2 members of the line-up of Passion come to Adventssingen.',
      'Marie Dietrich, Ole Engel, Jakob Frank, Ben Klose, Mia Krüger, Leon Lange, Pia Otto, Samuel Pohl, Svenja Roth',
      'This cannot be taken back. If you take the gathering out later, the 9 do not come back.',
    ])
  })

  it('ends only the paragraph under the project of the old link with the link sentence', async () => {
    signedIn()
    const clara = joined({ entering: 0, asked: 1, declined: 1, neverAnswered: 0, fromLineUp: 0 })
    checking(checked({ invitedCount: 1, projects: [clara, { ...clara, id: 2, name: 'Passion', oldLink: false }], leaving: [{ firstName: 'Clara', lastName: 'Zeller' }], confirmation: 'two' }))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium', 'Passion')
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(paragraphs()).toEqual([
      'Adventssingen joins Weihnachtsoratorium. For its one invited member this then holds:',
      'One member no longer stands at Adventssingen and is asked in Weihnachtsoratorium. They declined. Their link to Adventssingen then leads to the project.',
      'Adventssingen joins Passion. For its one invited member this then holds:',
      'One member no longer stands at Adventssingen and is asked in Passion. They declined.',
      'Clara Zeller',
      'This cannot be taken back. If you take the gathering out later, the one member does not come back.',
    ])
  })

  it('saves without the step when the join changes nothing for any member', async () => {
    signedIn()
    overviewOfTheGathering()
    checking(checked({ invitedCount: 4, projects: [joined({ entering: 0, asked: 0, declined: 0, neverAnswered: 0, fromLineUp: 0 })], leaving: [], confirmation: 'nothing' }))
    const sent = storing()
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/1'))
    expect(sent.map((body) => [body.projectIds, body.joinConfirmation])).toEqual([[[1], 'nothing']])
    expect(screen.queryByRole('heading', { level: 1, name: 'Check the change' })).toBeNull()
  })

  it('opens the step with the new numbers and checks the days of the form again when the outcome changed before the save without the step', async () => {
    signedIn()
    const checks = checking(checked({ invitedCount: 4, projects: [joined({ entering: 0, asked: 0, declined: 0, neverAnswered: 0, fromLineUp: 0 })], leaving: [], confirmation: 'nothing' }), checked(withResponses))
    const sent = answering(changed)
    renderEditFormOnTheFirstOfNovember()
    await screen.findByLabelText('Title')
    await pickDay('First day', '18')
    await pickDay('Last day', '20')
    await join('Weihnachtsoratorium')
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(sent.map((body) => body.joinConfirmation)).toEqual(['nothing'])
    const sentCheck = { projectIds: [1], firstDay: '2027-12-18', lastDay: '2027-12-20' }
    expect(checks).toEqual([sentCheck, sentCheck])
    expect(within(step()).getByRole('alert').textContent).toBe('Something changed at Adventssingen in the meantime. Check the change again.')
  })

  it('opens the step when members were invited after the form opened', async () => {
    signedIn(undefined, undefined, 0)
    const checks = checking(checked(withResponses))
    const sent = answering(changed)
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(sent.map((body) => body.joinConfirmation ?? null)).toEqual([null])
    expect(checks).toEqual([{ projectIds: [1], firstDay: '2027-12-06', lastDay: '2027-12-07' }])
    expect(within(step()).getByRole('alert').textContent).toBe('Something changed at Adventssingen in the meantime. Check the change again.')
  })

  it('opens the step at the next "Save" without a refused save when members were invited after the form opened', async () => {
    signedIn(undefined, undefined, 0)
    let reads = 0
    server.use(
      http.get('*/api/gatherings/:id/counts', () => {
        reads += 1
        return HttpResponse.json(pendingInvitations(reads === 1 ? 0 : 5))
      }),
    )
    const checks = checking(checked(withResponses))
    const sent = answering(changed)
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Back to the form' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(checks).toHaveLength(2)
    expect(sent).toHaveLength(1)
  })

  it('saves a gathering without invitations without the step', async () => {
    signedIn(undefined, undefined, 0)
    overviewOfTheGathering()
    const checks = checking(checked(withResponses))
    const sent = storing()
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/1'))
    expect(sent.map(({ projectIds, joinConfirmation }) => ({ projectIds, joinConfirmation }))).toEqual([{ projectIds: [1], joinConfirmation: undefined }])
    expect(checks).toEqual([])
  })

  it('checks the join with the days of the form', async () => {
    signedIn()
    const checks = checking(checked(withResponses))
    renderEditFormOnTheFirstOfNovember()
    await screen.findByLabelText('Title')
    await pickDay('First day', '18')
    await pickDay('Last day', '20')
    await join('Weihnachtsoratorium')
    await screen.findByRole('heading', { level: 1, name: 'Check the change' })
    expect(checks).toEqual([{ projectIds: [1], firstDay: '2027-12-18', lastDay: '2027-12-20' }])
  })

  it('returns to the form with every value and the focus on "Save"', async () => {
    signedIn()
    checking(checked(withResponses))
    renderApp('/gatherings/1/edit')
    const title = await screen.findByLabelText<HTMLInputElement>('Title')
    await userEvent.clear(title)
    await userEvent.type(title, 'Adventskonzert')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Back to the form' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' })))
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Adventskonzert')
    expect(screen.getByRole('checkbox', { name: 'Weihnachtsoratorium' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('heading', { level: 1, name: 'Edit Adventssingen' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1, name: 'Check the change' })).toBeNull()
  })

  it('returns to the form with the focus on "Save" when the main area had it before', async () => {
    signedIn()
    checking(checked(withResponses))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    const back = await screen.findByRole('button', { name: 'Back to the form' })
    await pressSkipLink()
    fireEvent.click(back)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' })))
  })

  it('treats a refused check as a refused "Save"', async () => {
    signedIn()
    checking(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '1' }] }, { status: 422 }))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    const text = await screen.findByText('The project Weihnachtsoratorium no longer exists. Its tick is removed. Save again.')
    await waitFor(() => expect(document.activeElement).toBe(text.closest('[data-slot="field-error"]')))
    expect(screen.queryByRole('heading', { level: 1, name: 'Check the change' })).toBeNull()
  })

  it('has every text of the step in German', () => {
    const title = 'Adventssingen'
    const name = 'Weihnachtsoratorium'
    expect(deutsch('join-check-title')).toBe('Änderung prüfen')
    expect(deutsch('join-check-opening', { count: 27, title, name })).toBe('Adventssingen kommt in Weihnachtsoratorium. Für seine 27 Eingeladenen gilt dann:')
    expect(deutsch('join-check-opening', { count: 1, title, name })).toBe('Adventssingen kommt in Weihnachtsoratorium. Für das eine eingeladene Mitglied gilt dann:')
    expect(deutsch('join-check-entering', { count: 18, cut: '', name })).toBe('18 wirken in Weihnachtsoratorium mit, denn sie haben zugesagt oder vorläufig zugesagt.')
    expect(deutsch('join-check-entering', { count: 1, cut: '', name })).toBe('Ein Mitglied wirkt in Weihnachtsoratorium mit, denn es hat zugesagt oder vorläufig zugesagt.')
    expect(deutsch('join-check-from-line-up', { count: 7, cut: '', title, name })).toBe('7 Mitwirkende von Weihnachtsoratorium kommen an Adventssingen.')
    expect(deutsch('join-check-from-line-up', { count: 1, cut: '', title, name })).toBe('Einer der Mitwirkenden von Weihnachtsoratorium kommt an Adventssingen.')
    expect(deutsch('join-check-asked', { count: 9, cut: '', title, name })).toBe('9 stehen nicht mehr an Adventssingen und sind in Weihnachtsoratorium angefragt.')
    expect(deutsch('join-check-asked', { count: 1, cut: '', title, name })).toBe('Ein Mitglied steht nicht mehr an Adventssingen und ist in Weihnachtsoratorium angefragt.')
    expect(deutsch('join-check-split', { declined: 4, neverAnswered: 5 })).toBe('4 davon haben abgesagt, 5 nie geantwortet.')
    expect(deutsch('join-check-split', { declined: 1, neverAnswered: 1 })).toBe('Einer davon hat abgesagt, einer nie geantwortet.')
    expect(deutsch('join-check-all-declined', { count: 4 })).toBe('Sie haben abgesagt.')
    expect(deutsch('join-check-all-declined', { count: 1 })).toBe('Es hat abgesagt.')
    expect(deutsch('join-check-none-answered', { count: 5 })).toBe('Sie haben nie geantwortet.')
    expect(deutsch('join-check-none-answered', { count: 1 })).toBe('Es hat nie geantwortet.')
    expect(deutsch('join-check-link', { count: 9, title })).toBe('Ihr Link zu Adventssingen führt dann zum Projekt.')
    expect(deutsch('join-check-link', { count: 1, title })).toBe('Sein Link zu Adventssingen führt dann zum Projekt.')
    expect(deutsch('join-check-closing', { count: 9 })).toBe('Das lässt sich nicht zurücknehmen. Hängst du das Treffen später aus, kommen die 9 nicht zurück.')
    expect(deutsch('join-check-closing', { count: 1 })).toBe('Das lässt sich nicht zurücknehmen. Hängst du das Treffen später aus, kommt das eine Mitglied nicht zurück.')
    expect(deutsch('join-check-closing', { count: 0 })).toBe('Das lässt sich nicht zurücknehmen.')
    expect(deutsch('join-check-save')).toBe('Speichern und ins Projekt hängen')
    expect(deutsch('join-check-back')).toBe('Zurück zum Formular')
    expect(deutsch('join-check-changed', { title })).toBe('An Adventssingen hat sich inzwischen etwas geändert. Prüfe die Änderung noch einmal.')
  })
})

describe('saving from the step "Check the change"', () => {
  it('saves with the confirmation and names the saved gathering on its overview', async () => {
    signedIn()
    overviewOfTheGathering()
    checking(checked(withResponses))
    const sent = storing()
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings/1'))
    expect(sent.map((body) => [body.title, body.projectIds, body.joinConfirmation])).toEqual([['Adventssingen', [1], 'first']])
    const notice = await screen.findByText('Adventssingen, Mon, December 6 – Tue, December 7, 2027 saved.')
    expect(notice.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    expect(notice.closest('[data-arrival-focus]')).toBeTruthy()
  })

  it('disables both buttons while the save runs', async () => {
    signedIn()
    checking(checked(withResponses))
    const pending: (() => void)[] = []
    server.use(
      http.put('*/api/gatherings/:id', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return new HttpResponse(null, { status: 500 })
      }),
    )
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    const save = await screen.findByRole('button', { name: 'Save and add to the project' })
    await userEvent.click(save)
    await waitFor(() => expect(isLocked(save)).toBe(true))
    expect(screen.getByRole('button', { name: 'Back to the form' }).hasAttribute('disabled')).toBe(true)
    for (const answer of pending) answer()
    await waitFor(() => expect(isLocked(save)).toBe(false))
  })

  it('names a failed save in the step and keeps it open', async () => {
    signedIn()
    checking(checked(withResponses))
    answering(() => new HttpResponse(null, { status: 500 }))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await pressWithFocusOnBody(await screen.findByRole('button', { name: 'Save and add to the project' }))
    const alert = await within(step()).findByText('Adunata did not answer. Try again in a moment.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(alert.closest('[role="alert"]')).toBeTruthy()
    expect(paragraphs()[1]).toBe('18 take part in Weihnachtsoratorium, because they accepted or accepted tentatively.')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save and add to the project' }).disabled).toBe(false)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save and add to the project' })))
  })

  it('closes the step and names the failure when a step after the save throws', async () => {
    signedIn()
    checking(checked(withResponses))
    const sent = storing()
    const { queryClient } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    const save = await screen.findByRole('button', { name: 'Save and add to the project' })
    vi.spyOn(queryClient, 'invalidateQueries').mockRejectedValueOnce(new Error('invalidation failed'))
    await userEvent.click(save)
    expect(await screen.findByText('Your change is saved, but the next page did not open. Reload the page.')).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1, name: 'Check the change' })).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' })))
    expect(sent).toHaveLength(1)
  })

  it('names a save that reached no server in the step', async () => {
    signedIn()
    checking(checked(withResponses))
    answering(() => HttpResponse.error())
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    expect(await within(step()).findByText('Adunata did not answer. Try again in a moment.')).toBeTruthy()
  })

  it('shows the new outcome when it changed while the step was open', async () => {
    signedIn()
    const without = leaving.filter((member) => member.firstName !== 'Mia')
    const checks = checking(checked(withResponses), checked({ ...withResponses, projects: [joined({ entering: 19, asked: 8, declined: 3 })], leaving: without, confirmation: 'second' }))
    const sent = answering((body) => (body.joinConfirmation === 'first' ? changed() : HttpResponse.json({ ...advent, projectIds: [1] })))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    const alert = await within(step()).findByText('Something changed at Adventssingen in the meantime. Check the change again.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('error')
    expect(checks).toHaveLength(2)
    expect(paragraphs()).toContain('19 take part in Weihnachtsoratorium, because they accepted or accepted tentatively.')
    expect(paragraphs()).toContain('8 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. 3 of them declined, 5 never answered. Their link to Adventssingen then leads to the project.')
    expect(step().textContent).not.toContain('Mia Krüger')
    expect(sent.map((body) => body.joinConfirmation)).toEqual(['first'])
  })

  it('returns to the form when a ticked project was deleted while the step was open', async () => {
    signedIn()
    checking(checked(withResponses))
    answering(() => HttpResponse.json({ errors: [{ field: 'projectIds', code: 'deleted', conflict: '1' }] }, { status: 422 }))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    const text = await screen.findByText('The project Weihnachtsoratorium no longer exists. Its tick is removed. Save again.')
    await waitFor(() => expect(document.activeElement).toBe(text.closest('[data-slot="field-error"]')))
    expect(screen.queryByRole('heading', { level: 1, name: 'Check the change' })).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Edit Adventssingen' })).toBeTruthy()
  })

  it('sends nothing when the organizer leaves while the step opens', async () => {
    signedIn()
    const checks = heldBack('post', '*/api/gatherings/:id/join-check', checked({ invitedCount: 4, projects: [joined({ entering: 0, asked: 0, declined: 0, neverAnswered: 0, fromLineUp: 0 })], leaving: [], confirmation: 'nothing' }))
    const gatherings = gatheringsHeldBack()
    storing()
    const requests = recordRequests(server)
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await waitFor(() => expect(checks).toHaveLength(1))
    await leaveForGatherings()
    await waitFor(() => expect(gatherings).toHaveLength(1))
    await settledAfter(checks)
    await settledAfter(gatherings)
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(requests.filter((request) => request.startsWith('PUT'))).toEqual([])
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it('opens no page when the organizer leaves while the step saves', async () => {
    signedIn()
    checking(checked(withResponses))
    const saves = heldBack('put', '*/api/gatherings/:id', () => HttpResponse.json({ ...advent, projectIds: [1] }))
    const gatherings = gatheringsHeldBack()
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await waitFor(() => expect(saves).toHaveLength(1))
    await leaveForGatherings()
    await waitFor(() => expect(gatherings).toHaveLength(1))
    await settledAfter(saves)
    await settledAfter(gatherings)
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it('sends nothing when the organizer leaves while the step loads the check again', async () => {
    signedIn()
    const checks: (() => void)[] = []
    let checkCount = 0
    server.use(
      http.post('*/api/gatherings/:id/join-check', async () => {
        checkCount += 1
        if (checkCount > 1) await new Promise<void>((resolve) => checks.push(resolve))
        return HttpResponse.json(withResponses)
      }),
    )
    answering(changed)
    const gatherings = gatheringsHeldBack()
    const requests = recordRequests(server)
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await waitFor(() => expect(checks).toHaveLength(1))
    await leaveForGatherings()
    await waitFor(() => expect(gatherings).toHaveLength(1))
    const before = requests.length
    await settledAfter(checks)
    await settledAfter(gatherings)
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(requests.slice(before).filter((request) => !request.startsWith('GET'))).toEqual([])
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it('sends nothing when the organizer presses "Save and add to the project" while the next page loads', async () => {
    signedIn()
    checking(checked(withResponses))
    const sent = storing()
    const gatherings = gatheringsHeldBack()
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    const save = await screen.findByRole('button', { name: 'Save and add to the project' })
    await leaveForGatherings()
    await waitFor(() => expect(gatherings).toHaveLength(1))
    await userEvent.click(save)
    expect(save.matches(':disabled')).toBe(false)
    for (const answer of gatherings) answer()
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(sent).toEqual([])
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it('closes the step and names the save when the organizer comes back after the step saved', async () => {
    signedIn()
    checking(checked(withResponses))
    const saves = heldBack('put', '*/api/gatherings/:id', () => HttpResponse.json({ ...advent, projectIds: [1] }))
    const gatherings = gatheringsHeldBack()
    const requests = recordRequests(server)
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await waitFor(() => expect(saves).toHaveLength(1))
    await leaveForGatherings()
    await waitFor(() => expect(gatherings.length).toBeGreaterThan(0))
    for (const answer of saves) answer()
    await within(screen.getByRole('main')).findByRole('link', { name: 'Adventssingen' })
    act(() => router.history.back())
    await waitFor(() => expect(router.state.status).toBe('idle'))
    for (const answer of gatherings) answer()
    expect(router.state.location.pathname).toBe('/gatherings/1/edit')
    expect(screen.queryByRole('heading', { level: 1, name: 'Check the change' })).toBeNull()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Adventssingen' })).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'Weihnachtsoratorium' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(false)
    expect(requests.filter((request) => request.startsWith('PUT'))).toHaveLength(1)
  })

  it('leaves a usable step when the organizer comes back after a failed save from the step', async () => {
    signedIn()
    checking(checked(withResponses))
    const saves = heldBack('put', '*/api/gatherings/:id', () => new HttpResponse(null, { status: 500 }))
    const gatherings = gatheringsHeldBack()
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await waitFor(() => expect(saves).toHaveLength(1))
    await leaveForGatherings()
    await waitFor(() => expect(gatherings.length).toBeGreaterThan(0))
    for (const answer of saves) answer()
    await within(step()).findByText('Adunata did not answer. Try again in a moment.')
    act(() => router.history.back())
    await waitFor(() => expect(router.state.status).toBe('idle'))
    for (const answer of gatherings) answer()
    expect(router.state.location.pathname).toBe('/gatherings/1/edit')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save and add to the project' }).disabled).toBe(false)
  })

  it('returns to a usable form when the organizer comes back after the step was refused as changed', async () => {
    signedIn()
    const checks = checking(checked(withResponses))
    const saves = heldBack('put', '*/api/gatherings/:id', changed)
    const gatherings = gatheringsHeldBack()
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await waitFor(() => expect(saves).toHaveLength(1))
    await leaveForGatherings()
    await waitFor(() => expect(gatherings.length).toBeGreaterThan(0))
    for (const answer of saves) answer()
    await waitFor(() => expect(screen.queryByRole('heading', { level: 1, name: 'Check the change' })).toBeNull())
    act(() => router.history.back())
    await waitFor(() => expect(router.state.status).toBe('idle'))
    for (const answer of gatherings) answer()
    expect(router.state.location.pathname).toBe('/gatherings/1/edit')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(false)
    expect(checks).toHaveLength(1)
  })

  it('leaves a usable step when the organizer comes back after the session ended during the save from the step', async () => {
    signedIn()
    checking(checked(withResponses))
    const saves = heldBack('put', '*/api/gatherings/:id', () => new HttpResponse(null, { status: 401 }))
    const gatherings = gatheringsHeldBack()
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await waitFor(() => expect(saves).toHaveLength(1))
    await leaveForGatherings()
    await waitFor(() => expect(gatherings.length).toBeGreaterThan(0))
    for (const answer of saves) answer()
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Save and add to the project' }))).toBe(false))
    act(() => router.history.back())
    await waitFor(() => expect(router.state.status).toBe('idle'))
    for (const answer of gatherings) answer()
    expect(router.state.location.pathname).toBe('/gatherings/1/edit')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save and add to the project' }).disabled).toBe(false)
  })

  it('keeps the organizer who left on the new page and clears the stored choices when the save shows that the session ended', async () => {
    signedIn()
    storeChoice('entry', { ticked: ['3'], search: 'ada', view: 'all' })
    checking(checked(withResponses))
    const saves = heldBack('put', '*/api/gatherings/:id', () => new HttpResponse(null, { status: 401 }))
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await waitFor(() => expect(saves).toHaveLength(1))
    await leaveForGatherings()
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    server.use(http.get('*/api/session', () => new HttpResponse(null, { status: 401 })))
    const requests = recordRequests(server)
    await settledAfter(saves)
    expect(storedChoice('entry')).toBeUndefined()
    expect(requests).not.toContain('GET /api/session')
    expect(router.state.location.pathname).toBe('/gatherings')
  })

  it('opens the step when the organizer comes back after its check answered while away', async () => {
    signedIn()
    const checks = heldBack('post', '*/api/gatherings/:id/join-check', checked(withResponses))
    const sent = storing()
    const gatherings = gatheringsHeldBack()
    const { router } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await waitFor(() => expect(checks).toHaveLength(1))
    await leaveForGatherings()
    await waitFor(() => expect(gatherings.length).toBeGreaterThan(0))
    for (const answer of checks) answer()
    await screen.findByRole('button', { name: 'Save and add to the project' })
    act(() => router.history.back())
    await waitFor(() => expect(router.state.status).toBe('idle'))
    for (const answer of gatherings) answer()
    expect(router.state.location.pathname).toBe('/gatherings/1/edit')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save and add to the project' }).disabled).toBe(false)
    expect(sent).toEqual([])
  })
})

describe('refusals after the step "Check the change"', () => {
  it('names a deleted gathering in the open step', async () => {
    signedIn()
    checking(checked(withResponses))
    answering(gone)
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    expect(await within(step()).findByText('This gathering no longer exists.')).toBeTruthy()
  })

  it('names an ended gathering in the form with the focus on "Save"', async () => {
    signedIn()
    checking(checked(withResponses))
    answering(() => refusal('gathering', 'ended'))
    renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    expect(await screen.findByText('This gathering has ended and can no longer change.')).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1, name: 'Check the change' })).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' })))
  })

  it('names the change in the open step in the language chosen afterwards', async () => {
    signedIn()
    checking(checked(withResponses))
    answering(changed)
    const { switchTo } = renderApp('/gatherings/1/edit')
    await join('Weihnachtsoratorium')
    await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
    await within(step()).findByText('Something changed at Adventssingen in the meantime. Check the change again.')
    switchTo('de')
    expect(screen.getByText(deutsch('join-check-changed', { title: 'Adventssingen' }))).toBeTruthy()
  })
})
