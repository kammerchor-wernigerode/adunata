// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListInvitationsMockHandler,
  getListMembersMockHandler,
  getListProjectsMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { Gathering, GatheringInput, MembersToTell } from '@/api/generated/model'
import { renderApp, violations } from '@/testing/app'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'

const server = setupApiServer(...notFoundAheadOfGathering)

const advent: Gathering = {
  id: 1,
  title: 'Adventssingen',
  places: ['Wernigerode'],
  placesProbable: false,
  daysProbable: false,
  description: null,
  start: { date: '2099-12-06' },
  end: { date: '2099-12-07' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}

function signedIn() {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler({ id: 9, firstName: 'Ada', lastName: 'Lovelace' }),
    getListProjectsMockHandler([{ id: 1, name: 'Weihnachtsoratorium', description: null, firstDay: null, lastDay: null, gatheringCount: 0, past: false, activeLineUpCount: 0 }]),
    getGetGatheringMockHandler(advent),
    getGetGatheringCountsMockHandler(pendingInvitations(3)),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    getListInvitationsMockHandler([]),
    getListMembersMockHandler([]),
    getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0, leftToInvite: 0 }),
  )
}

function saved() {
  return HttpResponse.json(advent)
}

function asking(mail: MembersToTell, decided: () => Response | Promise<Response> = saved) {
  const sent: GatheringInput[] = []
  server.use(
    http.put('*/api/gatherings/:id', async ({ request }) => {
      const body = (await request.json()) as GatheringInput
      sent.push(body)
      return body.notifyMembers === undefined ? HttpResponse.json(mail, { status: 409 }) : decided()
    }),
  )
  return sent
}

const three: MembersToTell = { count: 3, replaces: false }

async function saveWithNewPlace() {
  await openWithDialog()
  return screen.getByRole('dialog', { name: 'Send a mail about the change?' })
}

async function openWithDialog() {
  const app = renderApp('/gatherings/1/edit')
  await userEvent.type(await screen.findByRole('combobox', { name: 'Places (optional)' }), 'Halle{Enter}')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByRole('dialog', { name: 'Send a mail about the change?' })
  return app
}

async function saveFromStep() {
  server.use(
    http.post('*/api/gatherings/:id/join-check', () =>
      HttpResponse.json({ invitedCount: 3, projects: [{ id: 1, name: 'Weihnachtsoratorium', entering: 3, asked: 0, declined: 0, neverAnswered: 0, fromLineUp: 0, oldLink: false }], leaving: [], confirmation: 'first' }),
    ),
  )
  renderApp('/gatherings/1/edit')
  await userEvent.click(await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' }))
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Save and add to the project' }))
  return screen.findByRole('dialog', { name: 'Send a mail about the change?' })
}

function button(name: string) {
  return screen.getByRole('button', { name })
}

function heldBack() {
  const waiting: (() => void)[] = []
  const held = new Promise<void>((resolve) => waiting.push(resolve))
  return { held, release: () => waiting.forEach((resolve) => resolve()) }
}

function dialogIsGone() {
  return waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

describe('dialog about the change mail', () => {
  it('names three members and offers three choices with the focus on the first', async () => {
    signedIn()
    asking(three)
    const dialog = await saveWithNewPlace()
    expect(within(dialog).getByText('The mail goes to 3 members in 5 minutes. Whoever gets a new link with the mail can no longer use the old one then.')).toBeTruthy()
    expect(within(dialog).getAllByRole('button')).toEqual(['Cancel', 'Save without sending', 'Save and send mail'].map(button))
    await waitFor(() => expect(document.activeElement).toBe(button('Save and send mail')))
    expect(await violations(dialog)).toEqual([])
  })

  it('names one member', async () => {
    signedIn()
    asking({ count: 1, replaces: false })
    const dialog = await saveWithNewPlace()
    expect(within(dialog).getByText('The mail goes to one member in 5 minutes. Whoever gets a new link with the mail can no longer use the old one then.')).toBeTruthy()
  })

  it('says what happens to a mail that waits', async () => {
    signedIn()
    asking({ count: 3, replaces: true })
    const dialog = await saveWithNewPlace()
    expect(
      within(dialog).getByText(
        'The mail goes to 3 members in 5 minutes. It replaces the waiting mail about an earlier change. Without a new mail, the waiting one goes out with the new state. Whoever gets a new link with the mail can no longer use the old one then.',
      ),
    ).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Save without a new mail' })).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: 'Save without sending' })).toBeNull()
  })

  it.each([
    ['Save and send mail', true],
    ['Save without sending', false],
  ])('repeats the save after "%s" and leaves the form', async (name, notifyMembers) => {
    signedIn()
    const sent = asking(three)
    await saveWithNewPlace()
    await userEvent.click(button(name))
    await screen.findByRole('heading', { level: 1, name: 'Adventssingen' })
    expect(sent).toHaveLength(2)
    expect(sent[1]).toEqual({ ...sent[0], notifyMembers, replacesWaitingMail: false })
  })

  it('keeps the values and returns to "Save" after "Cancel"', async () => {
    signedIn()
    const sent = asking(three)
    await saveWithNewPlace()
    await userEvent.click(button('Cancel'))
    await dialogIsGone()
    await waitFor(() => expect(document.activeElement).toBe(button('Save')))
    expect(screen.getByText('Halle')).toBeTruthy()
    expect(sent).toHaveLength(1)
    await userEvent.click(button('Save'))
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })

  it('returns to the step "Check the change" after "Cancel" above it', async () => {
    signedIn()
    asking(three)
    await saveFromStep()
    await userEvent.click(button('Cancel'))
    await dialogIsGone()
    await waitFor(() => expect(document.activeElement).toBe(button('Save and add to the project')))
  })

  it('repeats the confirmed join with the decision', async () => {
    signedIn()
    const sent = asking(three)
    await saveFromStep()
    await userEvent.click(button('Save and send mail'))
    await screen.findByRole('heading', { level: 1, name: 'Adventssingen' })
    expect(sent[1]).toMatchObject({ joinConfirmation: 'first', projectIds: [1], notifyMembers: true })
  })

  it('stays open with disabled buttons while the save runs', async () => {
    signedIn()
    const { held, release } = heldBack()
    asking(three, () => held.then(saved))
    const dialog = await saveWithNewPlace()
    await userEvent.click(button('Save and send mail'))
    expect(button('Save and send mail').getAttribute('aria-disabled')).toBe('true')
    for (const name of ['Save without sending', 'Cancel']) expect(button(name)).toHaveProperty('disabled', true)
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBe(dialog)
    release()
    await screen.findByRole('heading', { level: 1, name: 'Adventssingen' })
  })

  it('stays open and names a failure of the server', async () => {
    signedIn()
    asking(three, () => new HttpResponse(null, { status: 500 }))
    const dialog = await saveWithNewPlace()
    await userEvent.click(button('Save and send mail'))
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).not.toBe(''))
    expect(button('Save and send mail').getAttribute('aria-disabled')).toBeNull()
  })

  it('asks again when the waiting mail left meanwhile', async () => {
    signedIn()
    asking({ count: 3, replaces: true }, () => HttpResponse.json({ count: 3, replaces: false }, { status: 409 }))
    const dialog = await saveWithNewPlace()
    await userEvent.click(button('Save without a new mail'))
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toBe('The waiting mail went out meanwhile. Choose again.'))
    expect(button('Save without sending')).toBeTruthy()
    expect(within(dialog).getByText('The mail goes to 3 members in 5 minutes. Whoever gets a new link with the mail can no longer use the old one then.')).toBeTruthy()
  })

  it('loads the gatherings again when the organizer goes back during the save', async () => {
    signedIn()
    const { held, release } = heldBack()
    asking(three, () => held.then(saved))
    let loads = 0
    server.use(
      http.get('*/api/gatherings', () => {
        loads += 1
        return HttpResponse.json({ upcoming: [], past: [], projects: [] })
      }),
    )
    const { router } = await openWithDialog()
    await userEvent.click(button('Save and send mail'))
    await act(() => router.navigate({ to: '/gatherings' }))
    await waitFor(() => expect(loads).toBe(1))
    release()
    await waitFor(() => expect(loads).toBe(2))
  })

  it('locks the form while it follows up on a refusal and asks again', async () => {
    signedIn()
    const { held, release } = heldBack()
    let refused = false
    server.use(
      http.post('*/api/gatherings/:id/join-check', async () => {
        await held
        return HttpResponse.json({ invitedCount: 3, projects: [], leaving: [], confirmation: 'second' })
      }),
      http.put('*/api/gatherings/:id', async ({ request }) => {
        const { notifyMembers } = (await request.json()) as GatheringInput
        if (notifyMembers === undefined) return HttpResponse.json(three, { status: 409 })
        if (refused) return saved()
        refused = true
        return HttpResponse.json({ errors: [{ field: 'projectIds', code: 'changed' }] }, { status: 422 })
      }),
    )
    await saveWithNewPlace()
    await userEvent.click(button('Save and send mail'))
    await dialogIsGone()
    await waitFor(() => expect(button('Save').getAttribute('aria-disabled')).toBe('true'))
    release()
    expect(await screen.findByRole('dialog', { name: 'Send a mail about the change?' })).toBeTruthy()
    await waitFor(() => expect(button('Save and send mail').getAttribute('aria-disabled')).toBeNull())
    await userEvent.click(button('Save and send mail'))
    await screen.findByRole('heading', { level: 1, name: 'Adventssingen' })
  })

  it('closes and leads to the refused field', async () => {
    signedIn()
    asking(three, () => HttpResponse.json({ errors: [{ field: 'title', code: 'tooLong' }] }, { status: 422 }))
    await saveWithNewPlace()
    await userEvent.click(button('Save and send mail'))
    await dialogIsGone()
    const title = screen.getByRole('combobox', { name: 'Title' })
    await waitFor(() => expect(document.activeElement).toBe(title))
    expect(title.getAttribute('aria-invalid')).toBe('true')
  })
})
