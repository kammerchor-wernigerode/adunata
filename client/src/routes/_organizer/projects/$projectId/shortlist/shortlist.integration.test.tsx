// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { getListAskedQueryKey, getListShortlistQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetProjectMockHandler,
  getLegalLinksMockHandler,
  getListAskedMockHandler,
  getListGatheringsMockHandler,
  getListMembersMockHandler,
  getListOrganizersMockHandler,
  getListProjectGatheringsMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
} from '@/api/generated/api.msw'
import type { AskedMember, LineUpMember, ListedProject, Member, ShortlistChange, ShortlistedMember } from '@/api/generated/model'
import * as actionStore from '@/hooks/actionStore'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { failedText, failure, gone } from '@/testing/answers'
import { followDestination, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { concert, counts } from '@/testing/records'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, sectionId: null }
const anton: Member = { ...ada, id: 2, firstName: 'Anton', lastName: 'Berger', sectionId: 1 }
const ben: Member = { ...ada, id: 3, firstName: 'Ben', lastName: 'Adler', active: false }
const clara: Member = { ...ada, id: 4, firstName: 'Clara', lastName: 'Albrecht' }
const dora: Member = { ...ada, id: 5, firstName: 'Dora', lastName: 'Weiss', active: false }
const hugo: Member = { ...ada, id: 6, firstName: 'Hugo', lastName: 'Ebert' }
const pia: Member = { ...ada, id: 7, firstName: 'Pia', lastName: 'Hartwig' }
const theo: Member = { ...ada, id: 8, firstName: 'Theo', lastName: 'Unger' }
const everyone = [ada, anton, ben, clara, dora, hugo, pia, theo]

function named({ id, firstName, lastName, sectionId, active }: Member) {
  return { memberId: id, firstName, lastName, sectionId: sectionId ?? null, active }
}

function noted(member: Member): ShortlistedMember {
  return { ...named(member), takenOffEverywhere: false }
}

function inLineUp(member: Member): LineUpMember {
  return { ...named(member), counts: { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }, lapsingAcceptances: 0, notifiable: false, remindable: false, linkActive: false }
}

function asked(member: Member): AskedMember {
  return { ...named(member), declineCount: 0 }
}

const oratorio: ListedProject = { id: 7, name: 'Weihnachtsoratorium', description: null, firstDay: null, lastDay: null, gatheringCount: 0, past: false, activeLineUpCount: 4 }
const passion: ListedProject = { ...oratorio, id: 8, name: 'Passion', activeLineUpCount: 3 }

const statusPattern = /of \d+ shortlisted/

function shortlistPage(shortlisted: Member[] = [anton, ben, theo]) {
  const changes: Required<ShortlistChange>[] = []
  let stored = shortlisted.map((member) => member.id)
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getGetProjectMockHandler(oratorio),
    getListMembersMockHandler(everyone),
    getListSectionsMockHandler([{ id: 1, name: 'Bass' }]),
    getListAskedMockHandler([asked(hugo)]),
    http.get('*/api/projects/8/line-up', () => HttpResponse.json([anton, pia, hugo].map(inLineUp))),
    http.get('*/api/projects/7/line-up', () => HttpResponse.json([inLineUp(clara)])),
    getListProjectGatheringsMockHandler({ upcoming: [], pastAndCancelled: [] }),
    getListProjectsMockHandler([oratorio, passion]),
    getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }),
    http.get('*/api/projects/7/shortlist', () => HttpResponse.json(everyone.filter((member) => stored.includes(member.id)).map(noted))),
    http.post('*/api/projects/7/shortlist', async ({ request }) => {
      const change = (await request.json()) as Required<ShortlistChange>
      changes.push(change)
      stored = [...stored.filter((id) => !change.removedMemberIds.includes(id)), ...change.memberIds]
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return { changes, ...renderApp('/projects/7/shortlist') }
}

function box(name: RegExp) {
  return screen.getByRole('checkbox', { name })
}

function row(name: RegExp) {
  return screen.getAllByRole('listitem').find((item) => item.closest('main') && name.test(item.textContent))
}

function rowTexts() {
  return screen
    .getAllByRole('listitem')
    .filter((item) => item.closest('main'))
    .map((item) => item.textContent)
}

function statusLine() {
  return screen.getAllByText(statusPattern).find((element) => element.getAttribute('role') !== 'status')!.textContent
}

async function applyPreselection(option: RegExp) {
  await userEvent.click(await screen.findByRole('button', { name: /Apply a preselection/ }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

describe('page "Shortlist members"', () => {
  it('shows its parts in order for a project without a gathering', async () => {
    const { container } = shortlistPage()
    const heading = await screen.findByRole('heading', { level: 1, name: 'Shortlist members' })
    await waitFor(() => expect(document.title.startsWith('Shortlist members')).toBe(true))
    expect(heading.compareDocumentPosition(screen.getByText('for the project Weihnachtsoratorium')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const parts = [
      screen.getByRole('button', { name: /Apply a preselection/ }),
      screen.getByText('Members', { selector: 'legend' }),
      screen.getByRole('searchbox', { name: 'Search members by name' }),
      screen.getByRole('radio', { name: 'All' }),
      screen.getByRole('radio', { name: 'Shortlisted' }),
      box(/Select all shown/),
      box(/Anton/),
      screen.getByRole('button', { name: 'Save' }),
      screen.getByRole('link', { name: 'Cancel' }),
    ]
    expect(parts.toSorted((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))).toEqual(parts)
    expect(screen.getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    expect(await violations(container)).toEqual([])
    expect(deutsch('shortlist-page-title')).toBe('Mitglieder vormerken')
    expect(deutsch('shortlist-subtitle', { name: 'Weihnachtsoratorium' }).replaceAll(/[\u2068\u2069]/g, '')).toBe('für das Projekt Weihnachtsoratorium')
    expect(deutsch('shortlist-view')).toBe('Vorgemerkte')
  })

  it('lists active and shortlisted members by last name and gives asked members and the line-up no check box', async () => {
    shortlistPage()
    await screen.findByRole('checkbox', { name: /Anton/ })
    expect(rowTexts()).toEqual([
      'Ben Adlershortlisted, Inactive',
      'Clara Albrechtin the line-up',
      'Anton BergerBassshortlisted',
      'Hugo Ebertasked',
      'Pia Hartwig',
      'Ada Lovelace',
      'Theo Ungershortlisted',
    ])
    expect(within(row(/Clara/)!).queryByRole('checkbox')).toBeNull()
    expect(within(row(/Hugo/)!).queryByRole('checkbox')).toBeNull()
    expect(['invite-asked', 'invite-in-line-up', 'shortlist-in'].map((text) => deutsch(text))).toEqual(['angefragt', 'wirkt mit', 'vorgemerkt'])
  })

  it('names each change in its row and in the status line until the tick is taken back', async () => {
    shortlistPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Pia/ }))
    await userEvent.click(box(/Theo/))
    expect(row(/Pia/)!.textContent).toBe('Pia Hartwigis added')
    expect(row(/Theo/)!.textContent).toBe('Theo Ungeris removed')
    expect(statusLine()).toBe('3 of 7 shortlisted, one is added, one is removed')
    await userEvent.click(box(/Ada/))
    expect(statusLine()).toBe('3 of 7 shortlisted, 2 are added, one is removed')
    await waitFor(() => expect(screen.getAllByRole('status').some((region) => region.textContent === '3 of 7 shortlisted, 2 are added, one is removed')).toBe(true))
    await userEvent.click(box(/Ada/))
    await userEvent.click(box(/Pia/))
    await userEvent.click(box(/Theo/))
    expect(row(/Pia/)!.textContent).toBe('Pia Hartwig')
    expect(row(/Theo/)!.textContent).toBe('Theo Ungershortlisted')
    expect(statusLine()).toBe('3 of 7 shortlisted')
    expect(deutsch('shortlist-status', { shortlisted: 4, total: 58 })).toBe('4 von 58 vorgemerkt')
    expect([1, 2].map((count) => deutsch('shortlist-status-added', { count }))).toEqual(['eines kommt dazu', '2 kommen dazu'])
    expect([1, 2].map((count) => deutsch('shortlist-status-removed', { count }))).toEqual(['eines wird herausgenommen', '2 werden herausgenommen'])
    expect([deutsch('shortlist-added'), deutsch('shortlist-removed')]).toEqual(['kommt dazu', 'wird herausgenommen'])
  })

  it('adds the line-up of another project without an asked member and never removes a tick', async () => {
    shortlistPage()
    await applyPreselection(/Passion/)
    await waitFor(() => expect(statusLine()).toBe('2 applied, 1 of them were ticked already. 3 of 7 shortlisted, one is added'))
    expect(row(/Anton/)!.textContent).toContain('shortlisted')
    expect(row(/Pia/)!.textContent).toContain('is added')
    expect(row(/Hugo/)!.textContent).toBe('Hugo Ebertasked')
    expect(box(/Theo/).getAttribute('aria-checked')).toBe('true')
    await userEvent.click(box(/Ada/))
    expect(statusLine()).toBe('3 of 7 shortlisted, 2 are added')
  })

  it('leaves the cleared tick of an inactive member who was invited to the applied gathering', async () => {
    shortlistPage()
    server.use(
      getListGatheringsMockHandler({ upcoming: [{ gathering: concert, counts }], past: [], projects: [] }),
      http.get('*/api/gatherings/5/invitations', () =>
        HttpResponse.json([ben, pia].map(({ id, firstName, lastName }) => ({ id, memberId: id, firstName, lastName, linkActive: true, notified: true }))),
      ),
    )
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ben/ }))
    await applyPreselection(/Concert/)
    await waitFor(() => expect(statusLine()).toBe('1 applied. 3 of 7 shortlisted, one is added, one is removed'))
    expect(box(/Ben/).getAttribute('aria-checked')).toBe('false')
  })

  it('locks "Save" until the members of a preselection are ticked', async () => {
    const { changes } = shortlistPage()
    const answers: ((response: Response) => void)[] = []
    server.use(http.get('*/api/projects/8/line-up', () => new Promise<Response>((resolve) => answers.push(resolve))))
    await applyPreselection(/Passion/)
    const save = screen.getByRole('button', { name: 'Save' })
    expect(save.hasAttribute('disabled')).toBe(true)
    await userEvent.click(box(/Ada/))
    expect(box(/Ada/).getAttribute('aria-checked')).toBe('true')
    await waitFor(() => expect(answers).toHaveLength(1))
    answers[0]!(HttpResponse.json([inLineUp(pia)]))
    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false))
    await userEvent.click(save)
    await waitFor(() => expect(changes).toEqual([{ memberIds: [pia.id, ada.id], removedMemberIds: [] }]))
  })

  it('does not offer the line-up of the project itself', async () => {
    shortlistPage()
    await userEvent.click(await screen.findByRole('button', { name: /Apply a preselection/ }))
    expect(await screen.findByRole('option', { name: /Passion/ })).toBeTruthy()
    expect(screen.queryByRole('option', { name: /Weihnachtsoratorium/ })).toBeNull()
  })

  it('ticks every active member with a check box through "All active members"', async () => {
    shortlistPage([])
    await applyPreselection(/All active members/)
    expect(screen.getAllByRole('checkbox', { checked: true }).map((ticked) => ticked.id)).toEqual(['invite-all-shown', ...[anton, pia, ada, theo].map(({ id }) => `invite-member-${id}`)])
    expect(statusLine()).toBe('4 applied. 0 of 6 shortlisted, 4 are added')
  })

  it('keeps every tick and shows the error in the bar when a preselection fails to load', async () => {
    shortlistPage()
    server.use(http.get('*/api/projects/8/line-up', failure))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Pia/ }))
    await applyPreselection(/Passion/)
    await waitFor(() => expect(document.querySelector('[data-slot="action-bar"] [data-variant="error"]')).toBeTruthy())
    expect(statusLine()).toBe('3 of 7 shortlisted, one is added')
  })

  it('changes only the shown rows through "Select all shown"', async () => {
    shortlistPage()
    const search = await screen.findByRole('searchbox', { name: 'Search members by name' })
    expect(box(/Select all shown/).getAttribute('aria-checked')).toBe('mixed')
    await userEvent.type(search, 'Pia')
    await userEvent.click(box(/Select all shown/))
    await userEvent.clear(search)
    expect(statusLine()).toBe('3 of 7 shortlisted, one is added')
    expect(row(/Pia/)!.textContent).toContain('is added')
    await userEvent.click(box(/Select all shown/))
    expect(box(/Select all shown/).getAttribute('aria-checked')).toBe('true')
    await userEvent.click(box(/Select all shown/))
    expect(screen.queryAllByRole('checkbox', { checked: true })).toEqual([])
    expect(statusLine()).toBe('3 of 7 shortlisted, 3 are removed')
    await userEvent.type(search, 'Hugo')
    expect(box(/Select all shown/).hasAttribute('disabled')).toBe(true)
  })

  it('keeps cleared rows in the view "Shortlisted" and adds those of a preselection', async () => {
    shortlistPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Ada/ }))
    await userEvent.click(box(/Theo/))
    await userEvent.click(screen.getByRole('radio', { name: 'Shortlisted' }))
    expect(rowTexts()).toEqual(['Ben Adlershortlisted, Inactive', 'Anton BergerBassshortlisted', 'Ada Lovelaceis added', 'Theo Ungeris removed'])
    await userEvent.click(box(/Ada/))
    expect(row(/Ada/)!.textContent).toBe('Ada Lovelace')
    await applyPreselection(/Passion/)
    await waitFor(() => expect(row(/Pia/)?.textContent).toBe('Pia Hartwigis added'))
  })

  it('resets an empty view and a search without a match into the search field', async () => {
    shortlistPage([])
    await userEvent.click(await screen.findByRole('radio', { name: 'Shortlisted' }))
    expect(screen.getByText('No member matches the filter.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    const search = screen.getByRole('searchbox', { name: 'Search members by name' })
    await userEvent.type(search, 'xyz')
    expect(screen.getByText('No member matches the search “xyz”.')).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(rowTexts()).toHaveLength(6)
    expect(document.activeElement).toBe(search)
  })

  it('sends only the changed ticks and opens the page of the project with the notice in focus', async () => {
    const { changes, router } = shortlistPage([anton, theo])
    await userEvent.click(await screen.findByRole('checkbox', { name: /Pia/ }))
    await userEvent.click(box(/Theo/))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(changes).toEqual([{ memberIds: [pia.id], removedMemberIds: [theo.id] }])
    const alert = (await screen.findByText('Shortlist saved.')).closest('[data-slot="alert"]')!
    expect(alert.getAttribute('data-variant')).toBe('success')
    await waitFor(() => expect(alert).toBe(document.activeElement))
    const section = (await screen.findByRole('heading', { level: 2, name: 'Shortlisted (2)' })).closest('section')!
    expect(within(section).getByText('Anton Berger')).toBeTruthy()
    expect(within(section).getByText('Pia Hartwig')).toBeTruthy()
    expect(deutsch('shortlist-saved')).toBe('Vorgemerkte gespeichert.')
  })

  it('says that the shortlist is saved without a changed tick too', async () => {
    const { changes } = shortlistPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Shortlist saved.')).toBeTruthy()
    expect(changes).toEqual([{ memberIds: [], removedMemberIds: [] }])
  })

  it('opens no page when the organizer leaves while the save runs', async () => {
    const { queryClient, router } = shortlistPage()
    const answers: ((response: Response) => void)[] = []
    server.use(getListOrganizersMockHandler([]), http.post('*/api/projects/7/shortlist', () => new Promise<Response>((resolve) => answers.push(resolve))))
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(answers).toHaveLength(1))
    await followDestination('Members')
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    const reloaded = () => queryClient.getQueryState(getListShortlistQueryKey(7))?.isInvalidated
    expect(reloaded()).toBe(false)
    const saveReturned = vi.spyOn(actionStore, 'ownSignShownLongEnough')
    onTestFinished(() => saveReturned.mockRestore())
    answers[0]!(new HttpResponse(null, { status: 204 }))
    await waitFor(() => expect(saveReturned).toHaveBeenCalled())
    expect(router.latestLocation.pathname).toBe('/members')
    expect(reloaded()).toBe(true)
  })

  it('stores nothing after "Cancel"', async () => {
    const { changes, router } = shortlistPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Pia/ }))
    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(await screen.findByRole('heading', { level: 2, name: 'Shortlisted (3)' })).toBeTruthy()
    expect(changes).toEqual([])
    expect(screen.queryByText('Shortlist saved.')).toBeNull()
  })

  it('keeps every tick after a failed save and hides the error at the next tick', async () => {
    shortlistPage()
    server.use(http.post('*/api/projects/7/shortlist', failure))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Pia/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const error = await screen.findByText(failedText)
    expect(error.closest('[data-slot="action-bar"]')).toBeTruthy()
    expect(statusLine()).toBe('3 of 7 shortlisted, one is added')
    await userEvent.click(box(/Ada/))
    expect(screen.queryByText(failedText)).toBeNull()
  })

  it('names a project deleted meanwhile with the way to the gatherings', async () => {
    shortlistPage()
    server.use(http.post('*/api/projects/7/shortlist', gone))
    await userEvent.click(await screen.findByRole('checkbox', { name: /Pia/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const bar = (await screen.findByText(/This project no longer exists\./)).closest<HTMLElement>('[data-slot="action-bar"]')!
    expect(within(bar).getByRole('link', { name: 'To the gatherings' }).getAttribute('href')).toBe('/gatherings')
    expect(box(/Pia/).getAttribute('aria-checked')).toBe('true')
  })

  it('drops the tick of a member who was asked meanwhile and follows unchanged rows', async () => {
    const { changes, queryClient } = shortlistPage()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Pia/ }))
    await userEvent.click(box(/Theo/))
    await userEvent.click(box(/Theo/))
    server.use(getListAskedMockHandler([asked(hugo), asked(pia)]), http.get('*/api/projects/7/shortlist', () => HttpResponse.json([noted(anton)])))
    await act(() => Promise.all([getListAskedQueryKey(7), getListShortlistQueryKey(7)].map((queryKey) => queryClient.invalidateQueries({ queryKey }))))
    await waitFor(() => expect(row(/Pia/)!.textContent).toBe('Pia Hartwigasked'))
    expect(row(/Theo/)!.textContent).toBe('Theo Unger')
    expect(statusLine()).toBe('1 of 6 shortlisted')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(changes).toEqual([{ memberIds: [], removedMemberIds: [] }]))
  })

  it('leaves a member unticked who is no longer asked after the tick was dropped', async () => {
    const { queryClient } = shortlistPage()
    const askNow = async (members: Member[]) => {
      server.use(getListAskedMockHandler(members.map(asked)))
      await act(() => queryClient.invalidateQueries({ queryKey: getListAskedQueryKey(7) }))
    }
    await userEvent.click(await screen.findByRole('checkbox', { name: /Pia/ }))
    await askNow([hugo, pia])
    await waitFor(() => expect(row(/Pia/)!.textContent).toBe('Pia Hartwigasked'))
    await askNow([hugo])
    expect((await screen.findByRole('checkbox', { name: /Pia/ })).getAttribute('aria-checked')).toBe('false')
    expect(row(/Pia/)!.textContent).toBe('Pia Hartwig')
    expect(statusLine()).toBe('3 of 7 shortlisted')
  })

  it('shows the page for a missing record for an unknown project', async () => {
    const { router } = shortlistPage()
    server.use(http.get('*/api/projects/7', gone))
    expect(await screen.findByText('Perhaps the project was deleted.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/7/shortlist')
  })

  it('shows the error of the route when the shortlist fails to load', async () => {
    silenceProvokedErrors('The API answered with status 500')
    shortlistPage()
    server.use(http.get('*/api/projects/7/shortlist', failure))
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1, name: 'Shortlist members' })).toBeNull()
  })
})
