// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { QueryClient } from '@tanstack/react-query'
import { createMemoryHistory } from '@tanstack/react-router'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { getListMembersQueryKey, getListOrganizersQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getLegalLinksMockHandler,
  getListGatheringsMockHandler,
  getListMembersMockHandler,
  getListOrganizersMockHandler,
  getListSectionsMockHandler,
} from '@/api/generated/api.msw'
import type { Member, MemberChange, Section } from '@/api/generated/model'
import { sessionQueryOptions } from '@/access/useOrganizer'
import { createBundle, formatMessage } from '@/l10n/bundle'
import type { Translate } from '@/l10n/translate'
import { resultRendered } from '@/lib/resultRendered'
import { gone, notAcceptedInForm, refusal, withoutReason } from '@/testing/answers'
import { closeQuestion, confirmQuestion, expectFailureInQuestion, focusedHeading, followDestination, openQuestion, pressSkipLink, pressWithFocusOnBody, renderApp, silenceProvokedErrors, statusRegions, violations } from '@/testing/app'
import { chooseOption, emulateCoarsePointer, openSelect } from '@/testing/fields'
import { heldRequest } from '@/testing/heldRequest'
import { retryIn, warningAbovePage } from '@/testing/lastState'
import { setupApiServer } from '@/testing/server'
import { instanceIn } from '@/testing/settings'
import { isLocked, labelOf, showSignsAtOnce, spinningControls } from '@/testing/signs'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)
const english: Translate = (id, args) =>
  formatMessage([createBundle('en', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/en.ftl'), 'utf8'))], id, args)

const ada: Member = {
  id: 1,
  firstName: 'Ada',
  lastName: 'Lovelace',
  mail: 'ada@example.org',
  language: 'en',
  active: true,
}
const clara: Member = { ...ada, id: 2, firstName: 'Clara', lastName: 'Schumann', mail: 'clara@example.org' }
const johannes: Member = {
  ...ada,
  id: 3,
  firstName: 'Johannes',
  lastName: 'Brahms',
  mail: 'jb@example.org',
  active: false,
}

const voices: Section[] = [
  { id: 11, name: 'Soprano' },
  { id: 12, name: 'Alto' },
  { id: 13, name: 'Tenor' },
  { id: 14, name: 'Bass' },
]

function signedIn(members: Member[] = [johannes, ada, clara], sections: Section[] = [], organizerIds: number[] = [ada.id]) {
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    getListMembersMockHandler(members),
    getListOrganizersMockHandler(organizerIds),
    getListSectionsMockHandler(sections),
  )
}

function holdAnswer(method: 'get' | 'put', route: string) {
  const answers: ((response: Response) => void)[] = []
  server.use(http[method](route, () => new Promise<Response>((resolve) => answers.push(resolve))))
  return async (response: Response) => {
    await waitFor(() => expect(answers).toHaveLength(1))
    answers[0]!(response)
  }
}

function countStatus(): HTMLElement {
  return statusRegions()[0]!
}

function visibleCount(): HTMLElement {
  return screen.getByRole('main').querySelector<HTMLElement>('p[tabindex="-1"]')!
}

function copyStatus(): HTMLElement {
  return statusRegions()[1]!
}

function copyButton(row: string): HTMLElement {
  return within(screen.getByRole('link', { name: row }).closest('li')!).getByRole('button')
}

function names(): string[] {
  return within(screen.getByRole('main').querySelector('ul')!)
    .getAllByRole('link')
    .map((link) => link.textContent)
}

describe('member list', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('searches by part of a last name ignoring case', async () => {
    signedIn()
    const { container } = renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    expect(await violations(container)).toEqual([])
    await userEvent.type(screen.getByLabelText('Search by name or mail address'), 'SCHU')
    expect(names()).toEqual(['Clara Schumann'])
    await waitFor(() => expect(countStatus().textContent).toBe('1 to 1 of 1 member'))
  })

  it('shows the count after each key press', async () => {
    signedIn()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    const search = screen.getByLabelText('Search by name or mail address')
    await userEvent.type(search, 'L')
    expect(visibleCount().textContent).toBe('1 to 3 of 3 members')
    await userEvent.type(search, 'o')
    expect(visibleCount().textContent).toBe('1 to 1 of 1 member')
    await userEvent.type(search, 'v')
    expect(visibleCount().textContent).toBe('1 to 1 of 1 member')
  })

  it('announces the count of a search once typing pauses', async () => {
    signedIn()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    vi.useFakeTimers()
    const search = screen.getByLabelText('Search by name or mail address')
    for (const key of ['L', 'Lo', 'Lov']) {
      fireEvent.change(search, { target: { value: key } })
      await act(() => vi.advanceTimersByTimeAsync(300))
      expect(countStatus().textContent).toBe('1 to 3 of 3 members')
    }
    await act(() => vi.advanceTimersByTimeAsync(199))
    expect(countStatus().textContent).toBe('1 to 3 of 3 members')
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(countStatus().textContent).toBe('1 to 1 of 1 member')
  })

  it('announces a filter change at once', async () => {
    signedIn()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    await userEvent.click(screen.getByRole('radio', { name: 'Active' }))
    expect(countStatus().textContent).toBe('1 to 2 of 2 active members')
  })

  it('announces a filter change at once while a search waits for its pause', async () => {
    signedIn()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    vi.useFakeTimers()
    fireEvent.change(screen.getByLabelText('Search by name or mail address'), { target: { value: 'L' } })
    await act(() => vi.advanceTimersByTimeAsync(100))
    fireEvent.click(screen.getByRole('radio', { name: 'Active' }))
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(countStatus().textContent).toBe('1 to 2 of 2 active members')
  })

  it('offers to add a member in the page header before the search field', async () => {
    signedIn()
    renderApp('/members')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Members' })
    const add = screen.getByRole('link', { name: 'Add member' })
    expect(heading.contains(add)).toBe(false)
    const controls = [...screen.getByRole('main').querySelectorAll('a, button, input')]
    expect(controls.slice(0, 2)).toEqual([add, screen.getByLabelText('Search by name or mail address')])
    expect(heading.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('filters active and inactive members', async () => {
    signedIn()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    await userEvent.click(screen.getByRole('radio', { name: 'Inactive' }))
    expect(names()).toEqual(['Johannes Brahms'])
    await userEvent.click(screen.getByRole('radio', { name: 'Active' }))
    expect(names()).toEqual(['Ada Lovelace', 'Clara Schumann'])
  })

  it('copies the mail address of a member and confirms it', async () => {
    signedIn()
    const user = userEvent.setup()
    const { container } = renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    await user.click(copyButton('Ada Lovelace'))
    expect(await navigator.clipboard.readText()).toBe('ada@example.org')
    const button = copyButton('Ada Lovelace')
    expect(button.getAttribute('aria-label')).toBe('Mail address of Ada Lovelace copied')
    expect(button.querySelector('.lucide-check')).not.toBeNull()
    expect(copyStatus().textContent).toBe('Mail address copied')
    expect(countStatus().textContent).toBe('1 to 3 of 3 members')
    expect(await violations(container)).toEqual([])
  })

  it('ends the confirmation after two seconds', async () => {
    signedIn()
    userEvent.setup()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    vi.useFakeTimers()
    const button = copyButton('Ada Lovelace')
    fireEvent.click(button)
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(button.getAttribute('aria-label')).toBe('Mail address of Ada Lovelace copied')
    await act(() => vi.advanceTimersByTimeAsync(1999))
    expect(button.getAttribute('aria-label')).toBe('Mail address of Ada Lovelace copied')
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(button.getAttribute('aria-label')).toBe('Copy mail address of Ada Lovelace')
    expect(button.querySelector('.lucide-copy')).not.toBeNull()
    expect(copyStatus().textContent).toBe('')
  })

  it.each([
    [{ firstName: 'Ada', lastName: 'Lovelace, Countess' }],
    [{ firstName: 'Ada "Bird"', lastName: 'Lovelace' }],
  ])('copies only the mail address for the name %o', async (name) => {
    signedIn([{ ...ada, ...name }])
    const user = userEvent.setup()
    renderApp('/members')
    await user.click(await screen.findByRole('button', { name: /^Copy mail address of / }))
    expect(await navigator.clipboard.readText()).toBe('ada@example.org')
  })

  it('offers to copy the mail address of an inactive member', async () => {
    signedIn()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Johannes Brahms' })
    expect(copyButton('Johannes Brahms').getAttribute('aria-label')).toBe('Copy mail address of Johannes Brahms')
  })

  it.each([
    ['rejects the write', () => vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('denied', 'NotAllowedError'))],
    ['offers no clipboard', () => vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard)],
  ])('names a failed copy when the browser %s', async (_, breakClipboard) => {
    signedIn()
    const user = userEvent.setup()
    const { container } = renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    breakClipboard()
    await user.click(copyButton('Ada Lovelace'))
    expect(copyStatus().textContent).toBe('Could not copy the mail address. Select and copy it by hand.')
    const button = copyButton('Ada Lovelace')
    expect(button.getAttribute('aria-label')).toBe('Copy mail address of Ada Lovelace')
    expect(button.querySelector('.lucide-copy')).not.toBeNull()
    expect(countStatus().textContent).toBe('1 to 3 of 3 members')
    expect(await violations(container)).toEqual([])
  })

  it('reports only the result of the latest copy', async () => {
    signedIn()
    const user = userEvent.setup()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    let finishFirst: (() => void) | undefined
    vi.spyOn(navigator.clipboard, 'writeText')
      .mockReturnValueOnce(new Promise<void>((resolve) => (finishFirst = resolve)))
      .mockRejectedValueOnce(new DOMException('denied', 'NotAllowedError'))
    await user.click(copyButton('Ada Lovelace'))
    await user.click(copyButton('Clara Schumann'))
    await act(async () => finishFirst?.())
    expect(copyStatus().textContent).toBe('Could not copy the mail address. Select and copy it by hand.')
    expect(copyButton('Ada Lovelace').getAttribute('aria-label')).toBe('Copy mail address of Ada Lovelace')
  })

  it('names a failed load of the list instead of showing an empty list', async () => {
    server.use(getLegalLinksMockHandler({}), getCurrentSessionMockHandler(ada), getListOrganizersMockHandler([]), getListSectionsMockHandler([]), http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    renderApp('/members')
    const alert = (await screen.findByText('The server did not answer. Try again in a moment.')).closest('[data-slot="alert"]')!
    expect(alert.getAttribute('data-variant')).toBe('error')
    expect(screen.getByRole('heading', { level: 1, name: 'Members' })).toBeTruthy()
    expect(screen.getByRole('main').querySelector('ul')).toBeNull()
    expect(screen.queryByText('No member matches.')).toBeNull()
  })

  it('names a failed load of the sections and retries it', async () => {
    signedIn([{ ...clara, sectionId: 12 }])
    server.use(http.get('*/api/sections', () => new HttpResponse(null, { status: 500 })))
    renderApp('/members')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(screen.getByRole('main').querySelector('ul')).toBeNull()
    server.use(getListSectionsMockHandler(voices))
    await userEvent.click(retry)
    expect(await screen.findByText('Alto')).toBeTruthy()
  })

  it('moves the focus to the main heading once "Try again" loads the list', async () => {
    signedIn()
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/members')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await screen.findByRole('link', { name: 'Clara Schumann' })
    await waitFor(() => expect(focusedHeading()).toBe('H1 Members'))
  })

  it('returns the focus to "Try again" when the list fails to load again', async () => {
    signedIn([{ ...clara, sectionId: 12 }])
    server.use(http.get('*/api/sections', () => new HttpResponse(null, { status: 500 })))
    renderApp('/members')
    const retry = await screen.findByRole<HTMLButtonElement>('button', { name: 'Try again' })
    await pressWithFocusOnBody(retry)
    await waitFor(() => expect(isLocked(retry)).toBe(false))
    expect(screen.getByRole('button', { name: 'Try again' })).toBe(retry)
    await waitFor(() => expect(document.activeElement).toBe(retry))
  })

  it('returns the focus to "Try again" when the list fails to load again without an answer', async () => {
    silenceProvokedErrors('fetch failed')
    signedIn([{ ...clara, sectionId: 12 }])
    server.use(http.get('*/api/sections', () => HttpResponse.error()))
    renderApp('/members')
    await pressWithFocusOnBody(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' })))
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Try again' }).disabled).toBe(false)
  })

  it('shows no error of the last visit when the list opens again and loads', async () => {
    silenceProvokedErrors('fetch failed')
    signedIn()
    server.use(http.get('*/api/members', () => HttpResponse.error()), instanceIn('Europe/Berlin'))
    const { router } = renderApp('/members')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
    await act(() => router.navigate({ to: '/settings' }))
    const reload = heldRequest('*/api/members')
    server.use(reload.handler)
    act(() => void router.navigate({ to: '/members' }))
    await reload.asked()
    await act(resultRendered)
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
    reload.answer(HttpResponse.json([clara]))
    expect(await screen.findByRole('link', { name: 'Clara Schumann' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('leaves the focus on the main area when the list fails to load again after a press on the skip link', async () => {
    const answer = await retryHeldList()
    await pressSkipLink()
    await answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Try again' }))).toBe(false))
    await act(resultRendered)
    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  it('leaves the focus on the main area when the list loads after a press on the skip link', async () => {
    const answer = await retryHeldList()
    await pressSkipLink()
    await answer(HttpResponse.json([clara]))
    await screen.findByRole('link', { name: 'Clara Schumann' })
    await act(resultRendered)
    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  it('moves the focus to the main heading once the list loads when the main area had it before "Try again"', async () => {
    signedIn()
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/members')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    await pressSkipLink()
    fireEvent.click(retry)
    await screen.findByRole('link', { name: 'Clara Schumann' })
    await waitFor(() => expect(focusedHeading()).toBe('H1 Members'))
  })

  it('names the organizer pages in the navigation and marks the current one', async () => {
    wideContainers()
    signedIn()
    renderApp('/members')
    const navigation = await screen.findByRole('navigation', { name: 'Main navigation' })
    expect(within(navigation).getByRole('link', { name: 'Members' }).getAttribute('aria-current')).toBe('page')
    expect(within(navigation).getByRole('link', { name: 'Gatherings' }).getAttribute('aria-current')).toBeNull()
    expect(within(navigation).queryAllByRole('button')).toEqual([])
    expect(within(navigation).getAllByRole('link').map((link) => link.textContent)).toEqual(['Gatherings', 'Members', 'Settings'])
    expect(screen.getByRole('button', { name: 'Account of Ada Lovelace' }).textContent).toBe('Ada Lovelace')
  })
})

async function retryHeldList() {
  signedIn()
  server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
  renderApp('/members')
  const retry = await screen.findByRole('button', { name: 'Try again' })
  const answer = holdAnswer('get', '*/api/members')
  await userEvent.click(retry)
  return answer
}

/** Records every request to delete Clara Schumann and answers it with the status. */
function deleting(status = 204) {
  const requests: string[] = []
  server.use(
    http.delete('*/api/members/2', () => {
      requests.push('delete')
      return status === 204 ? new HttpResponse(null, { status }) : HttpResponse.json({ errors: [] }, { status })
    }),
  )
  return requests
}

function saved(): Promise<MemberChange> {
  return new Promise((resolve) => {
    server.use(
      http.put('*/api/members/2', async ({ request }) => {
        const body = (await request.json()) as MemberChange
        resolve(body)
        return HttpResponse.json({ ...clara, ...body })
      }),
    )
  })
}

describe('member form', () => {
  it('names the address a new member collides with at the mail field', async () => {
    signedIn()
    server.use(
      http.post('*/api/members', () =>
        HttpResponse.json(
          { errors: [{ field: 'mail', code: 'taken', conflict: 'Ada@Example.org' }] },
          { status: 422 },
        ),
      ),
    )
    const { container } = renderApp('/members/new')
    await userEvent.type(await screen.findByLabelText('First name'), 'Augusta')
    await userEvent.type(screen.getByLabelText('Last name'), 'King')
    await userEvent.type(screen.getByLabelText('Mail address'), 'ada@example.org')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const mail = screen.getByLabelText('Mail address')
    await waitFor(() => expect(mail.getAttribute('aria-invalid')).toBe('true'))
    await waitFor(() => expect(document.activeElement).toBe(mail))
    const message = document.getElementById(mail.getAttribute('aria-describedby') ?? '')
    expect(message?.textContent).toBe('The address Ada@Example.org is already taken.')
    expect(await violations(container)).toEqual([])
  })

  it('describes neither "Active" nor "Organizer" without an error', async () => {
    signedIn()
    renderApp('/members/2')
    expect((await screen.findByRole('checkbox', { name: 'Active' })).hasAttribute('aria-describedby')).toBe(false)
    expect(screen.getByRole('checkbox', { name: 'Organizer' }).hasAttribute('aria-describedby')).toBe(false)
  })

  it('says that an invalid mail address is incomplete', async () => {
    signedIn()
    server.use(http.put('*/api/members/2', () => HttpResponse.json({ errors: [{ field: 'mail', code: 'invalid' }] }, { status: 422 })))
    renderApp('/members/2')
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    const mail = screen.getByLabelText('Mail address')
    await waitFor(() => expect(mail.getAttribute('aria-invalid')).toBe('true'))
    expect(mail.className).toMatch(/aria-invalid:border-2/)
    expect(document.getElementById(mail.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'This mail address is incomplete. Enter an address such as name@example.org.',
    )
    expect(deutsch('error-mail-invalid')).toBe('Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein.')
  })

  it('says that a refused first name is not valid', async () => {
    signedIn()
    server.use(http.put('*/api/members/2', () => HttpResponse.json({ errors: [{ field: 'firstName', code: 'invalid' }] }, { status: 422 })))
    renderApp('/members/2')
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    const firstName = screen.getByLabelText('First name')
    await waitFor(() => expect(firstName.getAttribute('aria-invalid')).toBe('true'))
    expect(document.getElementById(firstName.getAttribute('aria-describedby') ?? '')?.textContent).toBe('This value is not valid.')
    expect(deutsch('error-invalid')).toBe('Dieser Wert ist ungültig.')
  })

  it('refreshes projects and gatherings after a save, because activating a member places the member at gatherings', async () => {
    signedIn()
    const body = saved()
    const { router, queryClient } = renderApp('/members/2')
    queryClient.setQueryData(['/api/gatherings/5/overview'], { status: 200, data: { rows: [] } })
    queryClient.setQueryData(['/api/projects/7/line-up'], { status: 200, data: [] })
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await body
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    expect(queryClient.getQueryState(['/api/gatherings/5/overview'])?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(['/api/projects/7/line-up'])?.isInvalidated).toBe(true)
  })

  it('keeps the form in the history after a save', async () => {
    signedIn()
    const body = saved()
    const { router } = renderApp(createMemoryHistory({ initialEntries: ['/members', '/members/2'], initialIndex: 1 }))
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await body
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    await act(async () => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/members/2'))
  })

  describe('sheet music', () => {
    it('stores the chosen form and follows the section', async () => {
      signedIn(undefined, voices)
      const body = saved()
      const { container } = renderApp('/members/2')
      const section = await screen.findByLabelText('Section')
      const select = screen.getByLabelText('Sheet music')
      expect(select.textContent).toBe('Not specified')
      expect(section.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(select.hasAttribute('aria-describedby')).toBe(false)
      const options = (await openSelect(select)).getAllByRole('option').map((option) => option.textContent)
      await userEvent.keyboard('{Escape}')
      expect(options).toEqual(['Not specified', 'Paper', 'Digital'])
      expect(await violations(container)).toEqual([])
      await chooseOption(select, 'Digital')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect((await body).sheetMusicForm).toBe('digital')
      expect((['member-sheet-music', 'member-sheet-music-none', 'member-sheet-music-paper', 'member-sheet-music-digital'] as const).map((id) => deutsch(id))).toEqual(['Notenform', 'Keine Angabe', 'Papier', 'Digital'])
    })

    it('shows the stored form and removes it', async () => {
      signedIn([{ ...clara, sheetMusicForm: 'paper' }])
      const body = saved()
      renderApp('/members/2')
      const select = await screen.findByLabelText('Sheet music')
      expect(select.textContent).toBe('Paper')
      await chooseOption(select, 'Not specified')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect((await body).sheetMusicForm).toBeNull()
    })

    it('follows the language on the form of a new member without sections', async () => {
      signedIn()
      renderApp('/members/new')
      const language = await screen.findByLabelText('Language of mail')
      const select = screen.getByLabelText('Sheet music')
      expect(select.textContent).toBe('Not specified')
      expect(screen.queryByLabelText('Section')).toBeNull()
      expect(language.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
  })

  describe('section', () => {
    it('offers the sections in their order after the language', async () => {
      signedIn(undefined, voices)
      const body = saved()
      const { container } = renderApp('/members/2')
      const select = await screen.findByLabelText('Section')
      const options = (await openSelect(select)).getAllByRole('option').map((option) => option.textContent)
      await userEvent.keyboard('{Escape}')
      expect(options).toEqual(['No section', 'Soprano', 'Alto', 'Tenor', 'Bass'])
      const language = screen.getByLabelText('Language of mail')
      expect(language.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(select.hasAttribute('aria-describedby')).toBe(false)
      expect(await violations(container)).toEqual([])
      await chooseOption(select, 'Alto')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect((await body).sectionId).toBe(12)
      expect([deutsch('member-section'), deutsch('member-section-none')]).toEqual(['Register', 'Kein Register'])
    })

    it('removes the section', async () => {
      signedIn([{ ...clara, sectionId: 12 }], voices)
      const body = saved()
      renderApp('/members/2')
      const select = await screen.findByLabelText('Section')
      await waitFor(() => expect(select.textContent).toBe('Alto'))
      await chooseOption(select, 'No section')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect((await body).sectionId).toBeNull()
    })

    it('removes the section in the native select of a coarse pointer', async () => {
      emulateCoarsePointer()
      signedIn([{ ...clara, sectionId: 12 }], voices)
      const body = saved()
      renderApp('/members/2')
      const select = await screen.findByLabelText<HTMLSelectElement>('Section')
      expect(select.tagName).toBe('SELECT')
      expect(select.value).toBe('12')
      await userEvent.selectOptions(select, 'No section')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect((await body).sectionId).toBeNull()
    })

    it('keeps the refusal visible when the last section was deleted meanwhile', async () => {
    signedIn(undefined, [voices[1]!])
    let sent: MemberChange | undefined
    server.use(
      http.put('*/api/members/2', async ({ request }) => {
        sent = (await request.json()) as MemberChange
        return sent.sectionId === null
          ? HttpResponse.json({ ...clara, sectionId: null })
          : HttpResponse.json({ errors: [{ field: 'sectionId', code: 'invalid' }] }, { status: 422 })
      }),
    )
    renderApp('/members/2')
    await chooseOption(await screen.findByLabelText('Section'), 'Alto')
    server.use(getListSectionsMockHandler([]))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('This section no longer exists. Choose another one.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent?.sectionId).toBeNull())
  })

  it('hides the field without sections', async () => {
      signedIn()
      renderApp('/members/new')
      await screen.findByLabelText('Language of mail')
      expect(screen.queryByLabelText('Section')).toBeNull()
    })

    it('says that a section deleted meanwhile is gone and reloads the sections', async () => {
      signedIn(undefined, voices)
      server.use(http.put('*/api/members/2', () => HttpResponse.json({ errors: [{ field: 'sectionId', code: 'invalid' }] }, { status: 422 })))
      renderApp('/members/2')
      const select = await screen.findByLabelText('Section')
      await chooseOption(select, 'Alto')
      server.use(getListSectionsMockHandler(voices.filter((section) => section.name !== 'Alto')))
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(select.getAttribute('aria-invalid')).toBe('true'))
      expect(document.getElementById(select.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
        'This section no longer exists. Choose another one.',
      )
      expect(select.textContent).toBe('No section')
      await waitFor(() => expect(document.querySelector('select[aria-hidden] option[value="12"]')).toBeNull())
      expect((await openSelect(select)).queryByRole('option', { name: 'Alto' })).toBeNull()
      expect(deutsch('error-section-gone')).toBe('Dieses Register gibt es nicht mehr. Wähle ein anderes.')
    })
  })

  it('shows a failed save as an error alert in a region that was there before', async () => {
    signedIn()
    server.use(http.put('*/api/members/2', () => new HttpResponse(null, { status: 500 })))
    renderApp('/members/2')
    const save = await screen.findByRole('button', { name: 'Save' })
    const region = save.parentElement!.nextElementSibling!
    expect(region.getAttribute('role')).toBe('alert')
    expect(region.textContent).toBe('')
    await userEvent.click(save)
    const alert = await within(region as HTMLElement).findByText('The server did not answer. Try again in a moment.')
    expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('error')
  })

  it('keeps the typed name when the sections fail and offers them after "Try again"', async () => {
    signedIn()
    const sections = heldRequest('*/api/sections')
    server.use(sections.handler)
    const { container } = renderApp('/members/new')
    const firstName = await screen.findByLabelText<HTMLInputElement>('First name')
    await userEvent.type(firstName, 'Augusta')
    await sections.asked()
    sections.answer(new HttpResponse(null, { status: 500 }))
    const missing = await screen.findByRole('group', { name: 'Section' })
    expect(missing.closest('[role="alert"]')).toBeNull()
    expect(screen.getByText('Section: The server did not answer. Try again in a moment.').innerHTML).toBe('Section: The server did not answer. Try again in a moment.')
    expect(firstName.isConnected).toBe(true)
    expect(firstName.value).toBe('Augusta')
    expect(await violations(container)).toEqual([])
    server.use(getListSectionsMockHandler(voices))
    await userEvent.click(within(missing).getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Section')))
    expect(firstName.value).toBe('Augusta')
  })

  it('names a deleted section with the focus while the sections do not load', async () => {
    signedIn([{ ...clara, sectionId: 12 }])
    server.use(
      http.get('*/api/sections', () => new HttpResponse(null, { status: 500 })),
      http.put('*/api/members/2', () => HttpResponse.json({ errors: [{ field: 'sectionId', code: 'invalid' }] }, { status: 422 })),
    )
    const { container } = renderApp('/members/2')
    await screen.findByRole('group', { name: 'Section' })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const refused = (await screen.findByText('This section no longer exists. Choose another one.')).closest('[role="alert"]')
    await waitFor(() => expect(document.activeElement).toBe(refused))
    expect(await violations(container)).toEqual([])
    server.use(getListSectionsMockHandler(voices))
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Section')))
    expect(refused?.isConnected).toBe(true)
  })

  it('moves the focus to the error of a deleted section when the sections fail during the save', async () => {
    signedIn([{ ...clara, sectionId: 12 }])
    const sections = heldRequest('*/api/sections')
    const change = heldRequest('*/api/members/2', 'put')
    server.use(sections.handler, change.handler)
    renderApp('/members/2')
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await change.asked()
    sections.answer(new HttpResponse(null, { status: 500 }))
    await screen.findByRole('group', { name: 'Section' })
    change.answer(HttpResponse.json({ errors: [{ field: 'sectionId', code: 'invalid' }] }, { status: 422 }))
    const refused = (await screen.findByText('This section no longer exists. Choose another one.')).closest('[role="alert"]')
    await waitFor(() => expect(document.activeElement).toBe(refused))
  })

  it('keeps the focus on the error of a deleted section when the sections fail after it', async () => {
    signedIn([{ ...clara, sectionId: 12 }])
    const sections = heldRequest('*/api/sections')
    server.use(sections.handler, http.put('*/api/members/2', () => HttpResponse.json({ errors: [{ field: 'sectionId', code: 'invalid' }] }, { status: 422 })))
    renderApp('/members/2')
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    const refused = (await screen.findByText('This section no longer exists. Choose another one.')).closest('[role="alert"]')
    await waitFor(() => expect(document.activeElement).toBe(refused))
    sections.answer(new HttpResponse(null, { status: 500 }))
    await screen.findByRole('group', { name: 'Section' })
    expect(document.activeElement).toBe(refused)
  })

  it('returns the focus to "Save" after a failed save of a new member', async () => {
    signedIn()
    server.use(http.post('*/api/members', () => new HttpResponse(null, { status: 500 })))
    renderApp('/members/new')
    await userEvent.type(await screen.findByLabelText('First name'), 'Augusta')
    await userEvent.type(screen.getByLabelText('Last name'), 'King')
    await userEvent.type(screen.getByLabelText('Mail address'), 'augusta@example.org')
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressWithFocusOnBody(save)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('returns the focus to "Save" after a failed save of a change', async () => {
    signedIn()
    server.use(http.put('*/api/members/2', () => new HttpResponse(null, { status: 500 })))
    renderApp('/members/2')
    const firstName = await screen.findByLabelText('First name')
    await userEvent.clear(firstName)
    await userEvent.type(firstName, 'Clementine')
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressWithFocusOnBody(save)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('leaves the focus on the main area when a save fails after a press on the skip link', async () => {
    signedIn()
    const answer = holdAnswer('put', '*/api/members/2')
    renderApp('/members/2')
    const save = await screen.findByRole<HTMLButtonElement>('button', { name: 'Save' })
    await userEvent.click(save)
    await pressSkipLink()
    await answer(new HttpResponse(null, { status: 500 }))
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await act(resultRendered)
    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  it('leaves the focus on the main area when a save is refused after a press on the skip link', async () => {
    signedIn()
    const answer = holdAnswer('put', '*/api/members/2')
    renderApp('/members/2')
    const save = await screen.findByRole<HTMLButtonElement>('button', { name: 'Save' })
    await userEvent.click(save)
    await pressSkipLink()
    await answer(HttpResponse.json({ errors: [{ field: 'mail', code: 'taken', conflict: 'ada@example.org' }] }, { status: 422 }))
    await waitFor(() => expect(screen.getByLabelText('Mail address').getAttribute('aria-invalid')).toBe('true'))
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await act(resultRendered)
    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  it('returns the focus to "Save" after a failed save when the main area had it before', async () => {
    signedIn()
    server.use(http.put('*/api/members/2', () => new HttpResponse(null, { status: 500 })))
    renderApp('/members/2')
    const save = await screen.findByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressSkipLink()
    fireEvent.click(save)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('returns the focus to "Save" when a refusal names no field of the form', async () => {
    signedIn()
    server.use(http.put('*/api/members/2', () => HttpResponse.json({ errors: [{ field: 'body', code: 'invalid' }] }, { status: 422 })))
    renderApp('/members/2')
    const save = await screen.findByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressWithFocusOnBody(save)
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('returns the focus to "Save" when a new member is refused for a field the form does not show', async () => {
    signedIn()
    server.use(http.post('*/api/members', () => HttpResponse.json({ errors: [{ field: 'organizer', code: 'lastOrganizer' }] }, { status: 422 })))
    renderApp('/members/new')
    await userEvent.type(await screen.findByLabelText('First name'), 'Augusta')
    await userEvent.type(screen.getByLabelText('Last name'), 'King')
    await userEvent.type(screen.getByLabelText('Mail address'), 'augusta@example.org')
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressWithFocusOnBody(save)
    await waitFor(() => expect(isLocked(save)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('locks every field and button while a save runs', async () => {
    signedIn()
    const pending: (() => void)[] = []
    server.use(
      http.put('*/api/members/2', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return HttpResponse.json(clara)
      }),
    )
    const { router } = renderApp('/members/2')
    const save = await screen.findByRole('button', { name: 'Save' })
    await userEvent.click(save)
    const form = save.closest('form')!
    await waitFor(() => expect(isLocked(save)).toBe(true))
    for (const control of form.querySelectorAll(`input, select, button:not([id="${save.id}"])`)) expect(control.matches(':disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Delete member' }).matches(':disabled')).toBe(true)
    for (const answer of pending) answer()
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
  })

  describe('export', () => {
    const texts = {
      content: 'The stored data about Clara Schumann, as a JSON file. Texts elsewhere that mention Clara Schumann are not in it.',
      notice: 'The file holds personal data. It is not deleted automatically, so delete it once you no longer need it.',
    }

    it('describes the link to the file with both visible texts, before the deletion', async () => {
      signedIn()
      const { container } = renderApp('/members/2')
      const section = await screen.findByRole('region', { name: 'Export data' })
      const link = within(section).getByRole('link', { name: 'Download JSON', description: `${texts.content} ${texts.notice}` })
      expect(link.getAttribute('href')).toBe('/api/members/2/export')
      within(section).getByText(texts.content)
      within(section).getByText(texts.notice)
      const deletion = screen.getByRole('region', { name: 'Delete member' })
      expect(section.compareDocumentPosition(deletion)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(await violations(container)).toEqual([])
      expect(deutsch('member-export')).toBe('Daten exportieren')
      expect(deutsch('member-export-download')).toBe('JSON herunterladen')
      expect(deutsch('member-export-content', { name: 'Anna Bergmann' })).toBe(
        'Die gespeicherten Daten über Anna Bergmann, als JSON-Datei. Texte an anderer Stelle, die Anna Bergmann erwähnen, stehen nicht darin.',
      )
    })

    it('is missing on the page of a new member', async () => {
      signedIn()
      renderApp('/members/new')
      await screen.findByLabelText('First name')
      expect(screen.queryByRole('region', { name: 'Export data' })).toBeNull()
      expect(screen.queryByRole('link', { name: 'Download JSON' })).toBeNull()
    })
  })

  describe('deletion', () => {
    it('asks with the sentence of the form and sends nothing before the confirmation', async () => {
      signedIn()
      const requests = deleting()
      renderApp('/members/2')
      const question = await openQuestion('Delete member')
      expect(screen.getByRole('alertdialog', { name: 'Delete Clara Schumann?', description: 'This also removes all invitations, responses and waiting mail of Clara Schumann.' })).toBe(question)
      expect(within(question).getAllByRole('button').map(labelOf)).toEqual(['Back', 'Delete member'])
      expect(await violations(question)).toEqual([])
      await closeQuestion()
      expect(requests).toEqual([])
      const trigger = screen.getByRole('button', { name: 'Delete member' })
      expect(trigger.getAttribute('data-variant')).toBe('outline')
      await waitFor(() => expect(document.activeElement).toBe(trigger))
      expect(deutsch('member-delete-title', { name: 'Anna Bergmann' })).toBe('Anna Bergmann löschen?')
      expect(deutsch('overview-remind-back')).toBe('Zurück')
    })

    it('deletes after the confirmation and opens the member list', async () => {
      signedIn()
      const requests = deleting()
      const { router } = renderApp('/members/2')
      await confirmQuestion('Delete member')
      await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
      expect(requests).toEqual(['delete'])
      const alert = await screen.findByText('Clara Schumann was deleted.')
      expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement)
      expect(alert.closest('[data-slot="alert"]')?.getAttribute('data-variant')).toBe('success')
      expect(alert.closest('[role="status"], [role="alert"]')).toBeNull()
      expect(router.state.location.href).toBe('/members')
      expect(deutsch('members-deleted', { name: 'Anna Bergmann' })).toBe('Anna Bergmann ist gelöscht.')
    })

    it('leaves the form out of the history, so "Back" opens the member list before it, also when the roles answer last', async () => {
      signedIn()
      deleting()
      let answers = 0
      server.use(
        http.get('*/api/organizers', async () => {
          answers += 1
          if (answers > 1) await delay(50)
          return HttpResponse.json([ada.id])
        }),
      )
      server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
      const { router } = renderApp(createMemoryHistory({ initialEntries: ['/gatherings', '/members', '/members/2'], initialIndex: 2 }))
      await confirmQuestion('Delete member')
      await screen.findByText('Clara Schumann was deleted.')
      act(() => router.history.back())
      await waitFor(() => expect(router.state.location.state.deleted).toBeUndefined())
      expect(router.state.location.pathname).toBe('/members')
      expect(screen.queryByRole('heading', { level: 1, name: 'Edit Clara Schumann' })).toBeNull()
      act(() => router.history.back())
      await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    })

    it('sends nothing when the organizer leaves the page with the question open', async () => {
      signedIn()
      const requests = deleting()
      const { router } = renderApp('/members/2')
      await openQuestion('Delete member')
      await act(() => router.navigate({ to: '/members' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(requests).toEqual([])
    })

    it('counts a member that is already gone as deleted', async () => {
      signedIn()
      deleting(404)
      const { router } = renderApp('/members/2')
      await confirmQuestion('Delete member')
      await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
      expect(await screen.findByText('Clara Schumann was deleted.')).toBeTruthy()
      expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
    })

    it('keeps the question open when the member disappears from the list behind it', async () => {
      signedIn()
      deleting(404)
      const { queryClient, router } = renderApp('/members/2')
      const question = await openQuestion('Delete member')
      server.use(http.get('*/api/members', () => HttpResponse.json([johannes, ada])))
      await act(() => queryClient.refetchQueries({ queryKey: getListMembersQueryKey() }))
      expect(screen.getByRole('alertdialog', { name: 'Delete Clara Schumann?' })).toBe(question)
      await userEvent.click(within(question).getByRole('button', { name: 'Delete member' }))
      expect(await screen.findByText('Clara Schumann was deleted.')).toBeTruthy()
      expect(router.state.location.pathname).toBe('/members')
    })

    it('fills the form with the other member after a move between two forms with the question open', async () => {
      signedIn()
      const { router } = renderApp(createMemoryHistory({ initialEntries: ['/members/3', '/members/2'], initialIndex: 1 }))
      await openQuestion('Delete member')
      act(() => router.history.back())
      expect(await screen.findByRole('heading', { level: 1, name: 'Edit Johannes Brahms' })).toBeTruthy()
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(screen.getByLabelText<HTMLInputElement>('First name').value).toBe('Johannes')
    })

    it('names the refusal of the last organizer in the question until it closes', async () => {
      signedIn()
      const { router } = renderApp('/members/2')
      server.use(http.delete('*/api/members/2', () => refusedRole('lastOrganizer')))
      const question = await confirmQuestion('Delete member')
      const reason = await within(question).findByText('The instance needs at least one active organizer.')
      expect(reason.closest('[role="alert"]')).toBeTruthy()
      await waitFor(() => expect(document.activeElement).toBe(within(question).getByRole('button', { name: 'Back' })))
      expect(router.state.location.pathname).toBe('/members/2')
      await closeQuestion()
      expect(screen.queryByText('The instance needs at least one active organizer.')).toBeNull()
      const reopened = await openQuestion('Delete member')
      expect(reopened.querySelector('[data-slot="alert"]')).toBeNull()
    })

    it('names a failed deletion in the question', async () => {
      signedIn()
      deleting(500)
      const { router } = renderApp('/members/2')
      await expectFailureInQuestion('Delete member')
      expect(router.state.location.pathname).toBe('/members/2')
    })
  })

  it('shows no alert about a deletion on a plain visit', async () => {
    signedIn()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    expect(screen.queryByText(/was deleted/)).toBeNull()
  })
})

/** 97 active members whose last names sort in the order of their numbers. */
function many(count = 97): Member[] {
  return Array.from({ length: count }, (_, index) => ({
    ...ada,
    id: 100 + index,
    firstName: 'Member',
    lastName: `M${String(index + 1).padStart(3, '0')}`,
    mail: `m${index + 1}@example.org`,
    active: index % 2 === 0,
  }))
}

function recordingSaves(role: () => Response = () => new HttpResponse(null, { status: 204 })) {
  const requests: string[] = []
  const changes: MemberChange[] = []
  const answerRole = ({ request }: { request: Request }) => {
    requests.push(`${request.method} ${new URL(request.url).pathname}`)
    return role()
  }
  server.use(
    http.put('*/api/members/:id', async ({ request }) => {
      requests.push(`${request.method} ${new URL(request.url).pathname}`)
      const change = (await request.json()) as MemberChange
      changes.push(change)
      return HttpResponse.json(change)
    }),
    http.put('*/api/organizers/:id', answerRole),
    http.delete('*/api/organizers/:id', answerRole),
  )
  return { requests, changes }
}

function refusedRole(code: string) {
  return HttpResponse.json({ errors: [{ field: 'organizer', code }] }, { status: 422 })
}

async function rename(field: string, name: string) {
  const input = await screen.findByLabelText(field)
  await userEvent.clear(input)
  await userEvent.type(input, name)
}

function descriptionOf(element: HTMLElement): string {
  const ids = element.getAttribute('aria-describedby')?.split(' ') ?? []
  return ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' ')
}

describe('organizer role in the member form', () => {
  it('saves the name first and the role after it', async () => {
    signedIn()
    const { requests, changes } = recordingSaves()
    const { router } = renderApp('/members/2')
    await rename('Last name', 'Wieck')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Organizer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    expect(requests).toEqual(['PUT /api/members/2', 'PUT /api/organizers/2'])
    expect(changes[0]).toMatchObject({ lastName: 'Wieck', active: true })
    expect(changes[0]).not.toHaveProperty('organizer')
  })

  it('sends no request for a role that did not change', async () => {
    signedIn()
    const { requests } = recordingSaves()
    const { router } = renderApp('/members/1')
    await rename('Last name', 'King')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    expect(requests).toEqual(['PUT /api/members/1'])
  })

  it('leaves the role alone when somebody else changed it while the form was open', async () => {
    signedIn()
    const { requests } = recordingSaves()
    const { router, queryClient } = renderApp('/members/1')
    await rename('Last name', 'King')
    server.use(getListOrganizersMockHandler([clara.id]))
    await act(() => queryClient.refetchQueries({ queryKey: getListOrganizersQueryKey() }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    expect(requests).toEqual(['PUT /api/members/1'])
  })

  it('keeps the saved name and explains why the last organizer cannot lose the role', async () => {
    signedIn()
    const { requests, changes } = recordingSaves(() => refusedRole('lastOrganizer'))
    const { container, router } = renderApp('/members/1')
    await rename('First name', 'Augusta')
    const role = screen.getByRole('checkbox', { name: 'Organizer' })
    await userEvent.click(role)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(document.activeElement).toBe(role))
    expect(requests).toEqual(['PUT /api/members/1', 'DELETE /api/organizers/1'])
    expect(changes[0]).toMatchObject({ firstName: 'Augusta' })
    expect(descriptionOf(role)).toBe('The instance needs at least one active organizer.')
    expect(deutsch('error-last-organizer')).toBe('Die Instanz braucht mindestens einen aktiven Organisator.')
    expect(router.state.location.pathname).toBe('/members/1')
    expect(await violations(container)).toEqual([])
  })

  it.each([
    ['an invisible character', 'a new', 'ada\u200b@example.org', '/members/new', 'POST /api/members'],
    ['an invisible character', 'an existing', 'ada\u200b@example.org', '/members/2', 'PUT /api/members/2'],
    ['a typographic quote', 'a new', '„ada@example.org', '/members/new', 'POST /api/members'],
  ])('keeps an address with %s of %s member from the server until it is corrected', async (_, __, refused, address, expectedRequest) => {
    signedIn()
    const { requests, changes } = recordingSaves()
    server.use(
      http.post('*/api/members', async ({ request }) => {
        requests.push('POST /api/members')
        changes.push((await request.json()) as MemberChange)
        return HttpResponse.json(clara, { status: 201 })
      }),
    )
    renderApp(address)
    const mail = await screen.findByLabelText('Mail address')
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ada' } })
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Lovelace' } })
    fireEvent.change(mail, { target: { value: refused } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(document.activeElement).toBe(mail))
    expect(mail.getAttribute('aria-invalid')).toBe('true')
    expect(descriptionOf(mail)).toBe('This mail address is incomplete. Enter an address such as name@example.org.')
    expect(requests).toEqual([])
    fireEvent.change(mail, { target: { value: 'ada@example.org' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(requests).toEqual([expectedRequest]))
    expect(changes[0]).toMatchObject({ mail: 'ada@example.org' })
  })

  it('sends nothing while the role is on and the member is inactive', async () => {
    signedIn()
    const { requests } = recordingSaves()
    renderApp('/members/1')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Active' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const role = screen.getByRole('checkbox', { name: 'Organizer' })
    await waitFor(() => expect(document.activeElement).toBe(role))
    expect(requests).toEqual([])
    expect(descriptionOf(role)).toContain('Only active members can be organizers.')
    expect(deutsch('error-organizer-inactive')).toBe('Nur aktive Mitglieder können Organisatoren sein.')
  })

  it('shows at the checkbox that the server refused the role of a member deactivated meanwhile', async () => {
    signedIn()
    recordingSaves(() => refusedRole('invalid'))
    renderApp('/members/2')
    const role = await screen.findByRole('checkbox', { name: 'Organizer' })
    await userEvent.click(role)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(document.activeElement).toBe(role))
    expect(descriptionOf(role)).toContain('Only active members can be organizers.')
  })

  it('keeps the form open when the request for the role fails', async () => {
    signedIn()
    const { requests } = recordingSaves(() => HttpResponse.json('0123456789abcdef', { status: 500 }))
    const { router } = renderApp('/members/2')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Organizer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('This did not work. If it happens again, tell the operator the error 0123456789abcdef.')).toBeTruthy()
    expect(deutsch('error-failed', { id: 'x' })).toBe('Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler x.')
    expect(requests).toEqual(['PUT /api/members/2', 'PUT /api/organizers/2'])
    expect(router.state.location.pathname).toBe('/members/2')
  })

  it('shows the new name in the list after a refused role and "Cancel"', async () => {
    signedIn()
    recordingSaves(() => refusedRole('lastOrganizer'))
    renderApp('/members/1')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Organizer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('The instance needs at least one active organizer.')
    server.use(getListMembersMockHandler([{ ...ada, firstName: 'Augusta' }]))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByRole('link', { name: 'Augusta Lovelace' })).toBeTruthy()
  })

  it('shows an error and no form when the roles cannot be read', async () => {
    silenceProvokedErrors('The API answered with status 500')
    signedIn()
    server.use(http.get('*/api/organizers', () => new HttpResponse(null, { status: 500 })))
    renderApp('/members/2')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
})

function askingAboutLinks(count: number, decided: (change: MemberChange) => Response | Promise<Response> = (change) => HttpResponse.json(change)) {
  const changes: MemberChange[] = []
  server.use(
    http.put('*/api/members/:id', async ({ request }) => {
      const change = (await request.json()) as MemberChange
      changes.push(change)
      return typeof change.newLinks === 'boolean' ? decided(change) : HttpResponse.json({ count }, { status: 409 })
    }),
  )
  return changes
}

async function openLinksQuestion() {
  await rename('Mail address', 'clara@example.net')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  return screen.findByRole('dialog', { name: 'Send new links to clara@example.net?' })
}

describe('question about new links in the member form', () => {
  it('names the links that stop and sends new ones on Enter', async () => {
    signedIn()
    const changes = askingAboutLinks(3)
    const { router } = renderApp('/members/2')
    const dialog = await openLinksQuestion()
    expect(descriptionOf(dialog)).toBe(
      '3 links that went to the old address stop working. New links go out for gatherings and projects that can still get mail. A sign-in link is not replaced.',
    )
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Save and send new links' })))
    expect(await violations(dialog)).toEqual([])
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    expect(changes).toHaveLength(2)
    expect(changes[0]).not.toHaveProperty('newLinks')
    expect(changes[1]).toMatchObject({ mail: 'clara@example.net', newLinks: true })
  })

  it('names one link in both languages', () => {
    const count = { count: 1 }
    expect(english('member-links-text', count)).toMatch(/^One link that went to the old address stops working\. New links/)
    expect(deutsch('member-links-text', count)).toMatch(/^Ein Link, der an die alte Adresse ging, funktioniert dann nicht mehr\. Neue Links/)
  })

  it('saves without sending and changes the role after it', async () => {
    signedIn()
    const changes = askingAboutLinks(1)
    const roles: string[] = []
    server.use(
      http.put('*/api/organizers/2', () => {
        roles.push(`after ${changes.length} changes`)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { router } = renderApp('/members/2')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Organizer' }))
    const dialog = await openLinksQuestion()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save without sending' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    expect(changes[1]).toMatchObject({ newLinks: false })
    expect(roles).toEqual(['after 2 changes'])
  })

  it.each(['Cancel', 'Escape'])('keeps the form and saves nothing on %s', async (way) => {
    signedIn()
    const changes = askingAboutLinks(1)
    renderApp('/members/2')
    await rename('Last name', 'Wieck')
    const dialog = await openLinksQuestion()
    if (way === 'Escape') await userEvent.keyboard('{Escape}')
    else await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(changes).toHaveLength(1)
    expect(screen.getByLabelText<HTMLInputElement>('Last name').value).toBe('Wieck')
    expect(screen.getByLabelText<HTMLInputElement>('Mail address').value).toBe('clara@example.net')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' })))
  })

  it('stays open and locked while the request runs', async () => {
    signedIn()
    const answers: ((answer: Response) => void)[] = []
    const changes = askingAboutLinks(1, () => new Promise((resolve) => void answers.push(resolve)))
    const { router } = renderApp('/members/2')
    const dialog = await openLinksQuestion()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and send new links' }))
    await waitFor(() => expect(changes).toHaveLength(2))
    for (const button of within(dialog).getAllByRole<HTMLButtonElement>('button')) expect(button.disabled || isLocked(button)).toBe(true)
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBe(dialog)
    answers[0]?.(HttpResponse.json(clara))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    expect(changes).toHaveLength(2)
  })

  it('names a failure in the dialog and returns the focus to the pressed button', async () => {
    signedIn()
    askingAboutLinks(1, () => new HttpResponse(null, { status: 500 }))
    renderApp('/members/2')
    const dialog = await openLinksQuestion()
    const without = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Save without sending' })
    await userEvent.click(without)
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toBe('The server did not answer. Try again in a moment.'))
    await waitFor(() => expect(document.activeElement).toBe(without))
    expect(without.disabled).toBe(false)
  })

  it('closes on a refused field and names the refusal at the field', async () => {
    signedIn()
    const taken = { errors: [{ field: 'mail', code: 'taken', conflict: 'clara@example.net' }] }
    askingAboutLinks(1, () => HttpResponse.json(taken, { status: 422 }))
    renderApp('/members/2')
    const dialog = await openLinksQuestion()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and send new links' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const mail = screen.getByLabelText('Mail address')
    expect(descriptionOf(mail)).toBe('The address clara@example.net is already taken.')
    await waitFor(() => expect(document.activeElement).toBe(mail))
  })

  it('closes when the role is refused after the save and names the refusal at the checkbox', async () => {
    signedIn()
    askingAboutLinks(1)
    server.use(http.put('*/api/organizers/2', () => refusedRole('invalid')))
    renderApp('/members/2')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Organizer' }))
    const dialog = await openLinksQuestion()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save without sending' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const organizer = screen.getByRole('checkbox', { name: 'Organizer' })
    expect(organizer.getAttribute('aria-invalid')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(organizer))
  })
})

describe('roles in the member list', () => {
  it('labels only the members who hold the role', async () => {
    signedIn()
    renderApp('/members')
    const row = (await screen.findByRole('link', { name: 'Ada Lovelace' })).closest('li')!
    expect(within(row).getByText('Organizer')).toBeTruthy()
    expect(screen.getAllByText('Organizer')).toHaveLength(1)
    expect(deutsch('member-organizer')).toBe('Organisator')
  })

  it('shows an error and no row when the roles cannot be read, until a retry reads them', async () => {
    signedIn()
    server.use(http.get('*/api/organizers', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/members')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(screen.queryByRole('link', { name: 'Ada Lovelace' })).toBeNull()
    await userEvent.click(retry)
    expect(await screen.findByRole('link', { name: 'Ada Lovelace' })).toBeTruthy()
  })
})

describe('rows and pages of the member list', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the name, the label of an inactive member and the mail address in a row', async () => {
    signedIn([johannes], [], [])
    const { container } = renderApp('/members')
    const row = (await screen.findByRole('link', { name: 'Johannes Brahms' })).closest('li')!
    expect(within(row).getByText('Inactive').className).toContain('border-dashed')
    expect(within(row).queryByText('Organizer')).toBeNull()
    expect(within(row).getByText('jb@example.org')).toBeTruthy()
    expect(within(row).getByRole('button').getAttribute('data-variant')).toBe('ghost')
    expect(await violations(container)).toEqual([])
  })

  it('shows the label of an organizer only in the row of an organizer', async () => {
    signedIn([clara, ada], [], [clara.id])
    renderApp('/members')
    const row = (await screen.findByRole('link', { name: 'Clara Schumann' })).closest('li')!
    expect(within(row).getByText('Organizer')).toBeTruthy()
    expect(within(row).queryByText('Inactive')).toBeNull()
    const other = screen.getByRole('link', { name: 'Ada Lovelace' }).closest('li')!
    expect(within(other).queryByText('Organizer')).toBeNull()
  })

  it('shows the section as plain text before the mail address', async () => {
    signedIn([{ ...clara, sectionId: 12 }, johannes], voices)
    const { container } = renderApp('/members')
    const row = (await screen.findByRole('link', { name: 'Clara Schumann' })).closest('li')!
    const section = await within(row).findByText('Alto')
    expect(section.getAttribute('data-slot')).toBeNull()
    expect(section.nextElementSibling?.textContent).toBe('clara@example.org')
    const other = screen.getByRole('link', { name: 'Johannes Brahms' }).closest('li')!
    const emptyCell = within(other).getByText('jb@example.org').previousElementSibling!
    expect(emptyCell.textContent).toBe('')
    expect(emptyCell.className.split(' ')).toContain('@max-columns/list:empty:hidden')
    expect(emptyCell.className.split(' ')).not.toContain('empty:hidden')
    expect(await violations(container)).toEqual([])
  })

  it('turns to the next page, scrolls to the top and focuses the count', async () => {
    signedIn(many())
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { container } = renderApp('/members')
    await screen.findByRole('link', { name: 'Member M001' })
    const paging = screen.getByRole('navigation', { name: 'Pages' })
    expect(within(paging).getByText('Page 1 of 4')).toBeTruthy()
    expect(within(paging).getByRole<HTMLButtonElement>('button', { name: 'Previous' }).disabled).toBe(true)
    expect(names()).toHaveLength(25)
    await userEvent.click(within(paging).getByRole('button', { name: 'Next' }))
    expect(names()[0]).toBe('Member M026')
    expect(countStatus().textContent).toBe('26 to 50 of 97 members')
    expect(document.activeElement).toBe(visibleCount())
    expect(scroll).toHaveBeenCalledWith(0, 0)
    expect(deutsch('members-range', { first: 26, last: 50, total: 97, filter: 'all' })).toBe('26 bis 50 von 97 Mitgliedern')
    expect(await violations(container)).toEqual([])
  })

  it('disables the next button on the last page and returns with the keyboard', async () => {
    signedIn(many())
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    renderApp('/members')
    await screen.findByRole('link', { name: 'Member M001' })
    const paging = screen.getByRole('navigation', { name: 'Pages' })
    for (let turn = 0; turn < 3; turn++) await userEvent.click(within(paging).getByRole('button', { name: 'Next' }))
    expect(within(paging).getByText('Page 4 of 4')).toBeTruthy()
    expect(within(paging).getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(true)
    within(paging).getByRole('button', { name: 'Previous' }).focus()
    await userEvent.keyboard('{Enter}')
    expect(document.activeElement).toBe(visibleCount())
    expect(countStatus().textContent).toBe('51 to 75 of 97 members')
  })

  it('names the filter in the count and returns to page 1 on search', async () => {
    signedIn(many())
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    renderApp('/members')
    await screen.findByRole('link', { name: 'Member M001' })
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Active' }))
    expect(countStatus().textContent).toBe('1 to 25 of 49 active members')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.type(screen.getByLabelText('Search by name or mail address'), 'm0')
    expect(names()[0]).toBe('Member M001')
    expect(deutsch('members-range', { first: 1, last: 25, total: 40, filter: 'active' })).toBe('1 bis 25 von 40 aktiven Mitgliedern')
  })

  it('shows no paging with 25 members or fewer', async () => {
    signedIn(many(25))
    renderApp('/members')
    await screen.findByRole('link', { name: 'Member M001' })
    expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull()
  })

  it('names the cause of an empty result and resets search and filter', async () => {
    signedIn(many())
    const { container } = renderApp('/members')
    await screen.findByRole('link', { name: 'Member M001' })
    await userEvent.click(screen.getByRole('radio', { name: 'Inactive' }))
    await userEvent.type(screen.getByLabelText('Search by name or mail address'), 'xyz')
    expect(screen.getByText('No member matches the search “xyz” and the filter.')).toBeTruthy()
    expect(await violations(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(screen.getByLabelText<HTMLInputElement>('Search by name or mail address').value).toBe('')
    expect(screen.getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    await waitFor(() => expect(document.activeElement?.textContent).toBe('1 to 25 of 97 members'))
    await waitFor(() => expect(countStatus().textContent).toBe('1 to 25 of 97 members'))
    await followDestination('Members')
    await screen.findByRole('link', { name: 'Member M001' })
    expect(screen.getByLabelText<HTMLInputElement>('Search by name or mail address').value).toBe('')
    expect(screen.getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    expect(deutsch('members-empty-search', { term: 'xyz' })).toBe('Kein Mitglied passt auf die Suche „xyz“.')
    expect(deutsch('members-empty-filter')).toBe('Kein Mitglied passt auf den Filter.')
  })
})

const sectionList: Section[] = [
  { id: 3, name: 'Alto' },
  { id: 5, name: 'Bass' },
  { id: 7, name: 'Tenor' },
]

/** Three members of Alto, one of them inactive, two of Bass and one without a section. */
const sectioned: Member[] = [
  { ...ada, id: 21, firstName: 'Anna', lastName: 'Alt', mail: 'anna@example.org', sectionId: 3 },
  { ...ada, id: 22, firstName: 'Berta', lastName: 'Alt', mail: 'berta@example.org', sectionId: 3 },
  { ...ada, id: 23, firstName: 'Hanna', lastName: 'Alt', mail: 'hanna@example.org', sectionId: 3, active: false },
  { ...ada, id: 24, firstName: 'Bruno', lastName: 'Bass', mail: 'bruno@example.org', sectionId: 5 },
  { ...ada, id: 25, firstName: 'Bodo', lastName: 'Bass', mail: 'bodo@example.org', sectionId: 5 },
  { ...ada, id: 26, firstName: 'Nora', lastName: 'Ohne', mail: 'nora@example.org', sectionId: null },
]

function sectionChips(): HTMLElement[] {
  return within(screen.getByRole('toolbar', { name: 'Sections' })).getAllByRole('button')
}

function chips(): string[] {
  return sectionChips().map((button) => button.textContent)
}

function chip(name: string): HTMLElement {
  return within(screen.getByRole('toolbar', { name: 'Sections' })).getByRole('button', { name })
}

function pressed(): string[] {
  return sectionChips()
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

function moreFilters(): HTMLElement {
  return screen.getByRole('button', { name: /^More filters/ })
}

function expanded(): boolean {
  return moreFilters().getAttribute('aria-expanded') === 'true'
}

/** Opens the disclosure "More filters" of a narrow container, unless it is open already. */
async function openMoreFilters() {
  if (!expanded()) await userEvent.click(moreFilters())
}

/** Holds the answer to the request for the gatherings until the test releases it. */
function holdGatherings() {
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  let asked!: () => void
  const requested = new Promise<void>((resolve) => {
    asked = resolve
  })
  server.use(
    getListGatheringsMockHandler(async () => {
      asked()
      await held
      return { upcoming: [], past: [], projects: [] }
    }),
  )
  return { requested, release }
}

/** Answers the members and the sections and counts the requests for each. */
function counted(members: Member[], sections: Section[]) {
  const requests = { members: 0, sections: 0 }
  server.use(
    getListMembersMockHandler(() => {
      requests.members++
      return members
    }),
    getListSectionsMockHandler(() => {
      requests.sections++
      return sections
    }),
  )
  return requests
}

/** Waits until the router is idle and no query fetches, and again after the page has rendered the results, so a reload that starts with them has reached the mock too. */
async function settled({ router, queryClient }: Pick<ReturnType<typeof renderApp>, 'router' | 'queryClient'>) {
  const idle = () =>
    waitFor(() => {
      expect(router.state.status).toBe('idle')
      expect(queryClient.isFetching()).toBe(0)
    })
  await idle()
  await act(resultRendered)
  await idle()
}

/** Answers the members once and fails every later request for them as the given answer says, counting the requests. */
function failingReload(failure: () => Response) {
  const requests = { members: 0 }
  server.use(
    http.get('*/api/members', () => {
      requests.members++
      return requests.members === 1 ? HttpResponse.json(sectioned) : failure()
    }),
  )
  return requests
}

describe('section filter of the member list', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.documentElement.style.fontSize = ''
  })

  it('shows a chip per section in their order with the number of all its members and no section last', async () => {
    signedIn(sectioned, sectionList)
    const { container } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    expect(chips()).toEqual(['Alto 3', 'Bass 2', 'Tenor 0', 'No section 1'])
    for (const button of sectionChips()) {
      expect(button.getAttribute('aria-pressed')).toBe('false')
    }
    expect(await violations(container)).toEqual([])
    expect([deutsch('overview-filter-sections'), deutsch('overview-filter-no-section')]).toEqual(['Register', 'Ohne Register'])
  })

  it('shows no chip "No section" while every member has a section', async () => {
    signedIn(sectioned.filter((member) => member.sectionId !== null), sectionList)
    renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    expect(chips()).toEqual(['Alto 3', 'Bass 2', 'Tenor 0'])
  })

  it('keeps the numbers while search and "Show" narrow the list', async () => {
    signedIn(sectioned, sectionList)
    renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    await userEvent.click(screen.getByRole('radio', { name: 'Inactive' }))
    await userEvent.type(screen.getByLabelText('Search by name or mail address'), 'xyz')
    expect(chips()).toEqual(['Alto 3', 'Bass 2', 'Tenor 0', 'No section 1'])
  })

  it.each([
    ['narrow', () => {}],
    ['wide', wideContainers],
  ])('shows neither group nor disclosure without sections in a %s container', async (_width, setUp) => {
    setUp()
    signedIn(sectioned, [])
    renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(screen.queryByRole('toolbar', { name: 'Sections', hidden: true })).toBeNull()
    expect(screen.queryByRole('button', { name: /^More filters/ })).toBeNull()
  })

  it('names the chosen chips in the closed disclosure of a narrow container', async () => {
    signedIn(sectioned, sectionList)
    const { container } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(expanded()).toBe(false)
    expect(moreFilters().textContent).toBe('More filters')
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    expect(moreFilters().textContent).toBe('More filters (1 active)')
    expect(await violations(container)).toEqual([])
    expect(`${deutsch('overview-filter-more')} ${deutsch('overview-filter-active', { count: 1 })}`).toBe('Weitere Filter (1 aktiv)')
  })

  it('stands open without a head in a wide container', async () => {
    wideContainers()
    signedIn(sectioned, sectionList)
    renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(screen.queryByRole('button', { name: /^More filters/ })).toBeNull()
    expect(chips()).toHaveLength(4)
  })

  it('folds into the disclosure when the text grows in the same container and opens again when it shrinks', async () => {
    const textSize = wideContainers()
    signedIn(sectioned, sectionList)
    renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(screen.queryByRole('button', { name: /^More filters/ })).toBeNull()
    textSize('32px')
    expect(expanded()).toBe(false)
    textSize('16px')
    expect(screen.queryByRole('button', { name: /^More filters/ })).toBeNull()
    expect(chips()).toHaveLength(4)
  })

  it('adds the members of each chosen chip', async () => {
    signedIn(sectioned, sectionList)
    renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    await userEvent.click(chip('Bass 2'))
    expect(names()).toEqual(['Anna Alt', 'Berta Alt', 'Hanna Alt', 'Bruno Bass', 'Bodo Bass'])
    await userEvent.click(chip('Alto 3'))
    await userEvent.click(chip('Bass 2'))
    expect(names()).toHaveLength(6)
    await userEvent.click(chip('No section 1'))
    expect(names()).toEqual(['Nora Ohne'])
  })

  it('narrows the chosen section by "Show" and the search', async () => {
    signedIn(sectioned, sectionList)
    renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    await userEvent.click(screen.getByRole('radio', { name: 'Active' }))
    await userEvent.type(screen.getByLabelText('Search by name or mail address'), 'ann')
    expect(names()).toEqual(['Anna Alt'])
  })

  it('opens with "No section" chosen from a link', async () => {
    signedIn(sectioned, sectionList)
    renderApp('/members?sections=none')
    await screen.findByRole('link', { name: 'Nora Ohne' })
    expect(names()).toEqual(['Nora Ohne'])
    expect(pressed()).toEqual(['No section 1'])
    expect(expanded()).toBe(true)
    expect(moreFilters().textContent).toBe('More filters (1 active)')
  })

  it('opens the disclosure when the address chooses a chip later', async () => {
    signedIn(sectioned, sectionList)
    const { router } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(expanded()).toBe(false)
    await act(() => router.navigate({ to: '/members', search: { sections: 'none' } }))
    await waitFor(() => expect(expanded()).toBe(true))
    expect(moreFilters().textContent).toBe('More filters (1 active)')
    expect(pressed()).toEqual(['No section 1'])
  })

  it('adds up two chips chosen while the session reloads', async () => {
    signedIn(sectioned, sectionList)
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    let answer!: () => void
    const answered = new Promise<void>((resolve) => {
      answer = resolve
    })
    let asked = false
    server.use(
      getCurrentSessionMockHandler(async () => {
        asked = true
        await answered
        return ada
      }),
    )
    await queryClient.invalidateQueries({ queryKey: sessionQueryOptions().queryKey, refetchType: 'none' })
    try {
      await userEvent.click(chip('Alto 3'))
      await userEvent.click(chip('Bass 2'))
      expect(pressed()).toEqual(['Alto 3', 'Bass 2'])
      await waitFor(() => expect(asked).toBe(true))
    } finally {
      answer()
    }
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3,5' }))
    expect(pressed()).toEqual(['Alto 3', 'Bass 2'])
  })

  it('opens with one section chosen from a link', async () => {
    signedIn(sectioned, sectionList)
    renderApp('/members?sections=3')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(pressed()).toEqual(['Alto 3'])
    expect(names()).toEqual(['Anna Alt', 'Berta Alt', 'Hanna Alt'])
  })

  it('opens with a section and "No section" chosen from a link', async () => {
    signedIn(sectioned, sectionList)
    renderApp('/members?sections=3,none')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(pressed()).toEqual(['Alto 3', 'No section 1'])
  })

  it('ignores a section in the link that has no chip', async () => {
    signedIn(sectioned, sectionList)
    renderApp('/members?sections=999')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(moreFilters().textContent).toBe('More filters')
    await openMoreFilters()
    expect(pressed()).toEqual([])
    expect(names()).toHaveLength(6)
  })

  it('writes the chips into the address and keeps them on a reload', async () => {
    signedIn(sectioned, sectionList)
    const history = createMemoryHistory({ initialEntries: ['/members'] })
    const { router, unmount } = renderApp(history)
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    expect(document.activeElement).toBe(chip('Alto 3'))
    await userEvent.click(chip('No section 1'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3,none' }))
    unmount()
    renderApp(history)
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(pressed()).toEqual(['Alto 3', 'No section 1'])
    expect(names()).toEqual(['Anna Alt', 'Berta Alt', 'Hanna Alt', 'Nora Ohne'])
  })

  it('keeps a single section on a reload', async () => {
    signedIn(sectioned, sectionList)
    const history = createMemoryHistory({ initialEntries: ['/members'] })
    const { router, unmount } = renderApp(history)
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3' }))
    unmount()
    renderApp(history)
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(pressed()).toEqual(['Alto 3'])
    await userEvent.click(chip('Alto 3'))
    await waitFor(() => expect(history.location.pathname + history.location.search).toBe('/members'))
  })

  it('leaves the member list on Back after a chip', async () => {
    signedIn(sectioned, sectionList)
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    const { router } = renderApp(createMemoryHistory({ initialEntries: ['/gatherings', '/members'], initialIndex: 1 }))
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3' }))
    await act(async () => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('keeps the alert of a deletion after a chip', async () => {
    signedIn(sectioned, sectionList)
    const { router } = renderApp('/gatherings')
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    await act(() => router.navigate({ to: '/members', state: { deleted: 'Clara Schumann' } }))
    await screen.findByText('Clara Schumann was deleted.')
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3' }))
    expect(screen.getByText('Clara Schumann was deleted.')).toBeTruthy()
    expect(document.activeElement).toBe(chip('Alto 3'))
  })

  it('names an empty result of a section filter and resets the chips', async () => {
    signedIn(sectioned.map((member) => (member.sectionId === 5 ? { ...member, sectionId: 7 } : member)), sectionList)
    const { router } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await userEvent.click(screen.getByRole('radio', { name: 'Inactive' }))
    await openMoreFilters()
    await userEvent.click(chip('Tenor 2'))
    expect(screen.getByText('No member matches the filter.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    expect(pressed()).toEqual([])
    expect(names()).toHaveLength(6)
    await waitFor(() => expect(router.state.location.href).toBe('/members'))
    await waitFor(() => expect(document.activeElement?.textContent).toBe('1 to 6 of 6 members'))
  })

  it('announces a section chip at once', async () => {
    signedIn(sectioned, sectionList)
    renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    expect(countStatus().textContent).toBe('1 to 3 of 3 members')
    expect(deutsch('members-range', { first: 1, last: 3, total: 3, filter: 'all' })).toBe('1 bis 3 von 3 Mitgliedern')
  })

  it('returns to page 1 on a section chip', async () => {
    signedIn(
      many().map((member, index) => Object.assign(member, { sectionId: index % 3 === 0 ? 3 : 5 })),
      sectionList,
    )
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    renderApp('/members')
    await screen.findByRole('link', { name: 'Member M001' })
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await openMoreFilters()
    await userEvent.click(chip('Alto 33'))
    expect(names()[0]).toBe('Member M001')
    expect(countStatus().textContent).toBe('1 to 25 of 33 members')
  })

  it('keeps the page when the address changes without changing the chosen chips', async () => {
    signedIn(
      many().map((member, index) => Object.assign(member, { sectionId: index % 3 === 0 ? 3 : 5 })),
      sectionList,
    )
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { router } = renderApp('/members?sections=5,3')
    await screen.findByRole('link', { name: 'Member M001' })
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await act(() => router.navigate({ to: '/members', search: { sections: '3,5,999' } }))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3,5,999' }))
    expect(countStatus().textContent).toBe('26 to 50 of 97 members')
  })

  it('returns to page 1 when the address changes the chips', async () => {
    signedIn(
      many().map((member, index) => Object.assign(member, { sectionId: index % 3 === 0 ? 3 : 5 })),
      sectionList,
    )
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { router } = renderApp('/members?sections=5')
    await screen.findByRole('link', { name: 'Member M002' })
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await act(() => router.navigate({ to: '/members' }))
    await waitFor(() => expect(names()[0]).toBe('Member M001'))
    expect(countStatus().textContent).toBe('1 to 25 of 97 members')
    await act(() => router.navigate({ to: '/members', search: { sections: '5' } }))
    await waitFor(() => expect(names()[0]).toBe('Member M002'))
    expect(countStatus().textContent).toBe('1 to 25 of 64 members')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await act(() => router.navigate({ to: '/members', search: { sections: '3' } }))
    await waitFor(() => expect(names()[0]).toBe('Member M001'))
    expect(countStatus().textContent).toBe('1 to 25 of 33 members')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await act(async () => router.history.back())
    await waitFor(() => expect(names()[0]).toBe('Member M002'))
    expect(countStatus().textContent).toBe('1 to 25 of 64 members')
  })

  it('keeps search, "Show", chips, page and count while another page loads', async () => {
    signedIn(
      many(60).map((member) => Object.assign(member, { sectionId: 3 })),
      sectionList,
    )
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const gatherings = holdGatherings()
    const { router } = renderApp('/members?sections=3')
    await screen.findByRole('link', { name: 'Member M001' })
    await userEvent.click(screen.getByRole('radio', { name: 'Active' }))
    await userEvent.type(searchField(), 'member')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    try {
      await followDestination('Gatherings')
      await gatherings.requested
      expect(router.state.location.pathname).toBe('/gatherings')
      expect(searchField().value).toBe('member')
      expect(chosenStatus()).toBe('Active')
      expect(pressed()).toEqual(['Alto 60'])
      expect(names()).toEqual(['Member M051', 'Member M053', 'Member M055', 'Member M057', 'Member M059'])
      expect(visibleCount().textContent).toBe('26 to 30 of 30 active members')
      await waitFor(() => expect(countStatus().textContent).toBe('26 to 30 of 30 active members'))
      expect(within(screen.getByRole('navigation', { name: 'Pages' })).getByText('Page 2 of 2')).toBeTruthy()
    } finally {
      gatherings.release()
    }
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(deutsch('members-range', { first: 26, last: 30, total: 30, filter: 'active' })).toBe('26 bis 30 von 30 aktiven Mitgliedern')
  })

  it('keeps the alert of a deletion while another page loads', async () => {
    signedIn(sectioned, sectionList)
    const gatherings = holdGatherings()
    const { router } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await act(() => router.navigate({ to: '/members', state: { deleted: 'Anna Bergmann' } }))
    await screen.findByText('Anna Bergmann was deleted.')
    try {
      await followDestination('Gatherings')
      await gatherings.requested
      expect(router.state.location.pathname).toBe('/gatherings')
      expect(screen.getByText('Anna Bergmann was deleted.')).toBeTruthy()
    } finally {
      gatherings.release()
    }
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(deutsch('members-deleted', { name: 'Anna Bergmann' })).toBe('Anna Bergmann ist gelöscht.')
  })

  it('loads the members again on "Members" in the menu', async () => {
    signedIn(sectioned, sectionList)
    const members = [...sectioned]
    const requests = counted(members, sectionList)
    const app = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(requests.members).toBe(1)
    members.push({ ...ada, id: 27, firstName: 'Paula', lastName: 'Neu', mail: 'paula@example.org', sectionId: 3 })
    await followDestination('Members')
    expect(await screen.findByRole('link', { name: 'Paula Neu' })).toBeTruthy()
    await settled(app)
    expect(requests.members).toBe(2)
  })

  it('drops the chips and loads the members again on "Members" in the menu', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    const { router, queryClient } = renderApp('/members?sections=3')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(requests.members).toBe(1)
    await followDestination('Members')
    await waitFor(() => expect(router.state.location.href).toBe('/members'))
    await waitFor(() => expect(requests.members).toBe(2))
    await settled({ router, queryClient })
    expect(requests.members).toBe(2)
    expect(pressed()).toEqual([])
    expect(names()).toHaveLength(6)
  })

  it('loads nothing on a chip', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3' }))
    await userEvent.click(chip('No section 1'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3,none' }))
    await userEvent.click(chip('Alto 3'))
    await userEvent.click(chip('No section 1'))
    await waitFor(() => expect(router.state.location.href).toBe('/members'))
    await settled({ router, queryClient })
    expect(requests).toEqual({ members: 1, sections: 1 })
  })

  it('adds no entry to the history on "Members" in the menu after a chip on and off', async () => {
    signedIn(sectioned, sectionList)
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    const requests = counted(sectioned, sectionList)
    const { router, queryClient } = renderApp(createMemoryHistory({ initialEntries: ['/gatherings', '/members'], initialIndex: 1 }))
    await screen.findByRole('link', { name: 'Anna Alt' })
    const entries = router.history.length
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3' }))
    await userEvent.click(chip('Alto 3'))
    await waitFor(() => expect(router.state.location.href).toBe('/members'))
    await settled({ router, queryClient })
    await followDestination('Members')
    await waitFor(() => expect(requests.members).toBe(2))
    await settled({ router, queryClient })
    expect(requests.members).toBe(2)
    expect(router.history.length).toBe(entries)
    await act(async () => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
  })

  it('keeps a chip chosen during the session check while another page loads and after Back', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    const gatherings = holdGatherings()
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await openMoreFilters()
    let answer!: () => void
    const answered = new Promise<void>((resolve) => {
      answer = resolve
    })
    let asked = false
    server.use(
      getCurrentSessionMockHandler(async () => {
        asked = true
        await answered
        return ada
      }),
    )
    await queryClient.invalidateQueries({ queryKey: sessionQueryOptions().queryKey, refetchType: 'none' })
    try {
      await userEvent.click(chip('Alto 3'))
      await waitFor(() => expect(asked).toBe(true))
      await followDestination('Gatherings')
      expect(router.state.location.pathname).toBe('/gatherings')
      expect(pressed()).toEqual(['Alto 3'])
      expect(names()).toEqual(['Anna Alt', 'Berta Alt', 'Hanna Alt'])
      answer()
      await gatherings.requested
      expect(router.state.location.pathname).toBe('/gatherings')
      expect(pressed()).toEqual(['Alto 3'])
      expect(names()).toEqual(['Anna Alt', 'Berta Alt', 'Hanna Alt'])
    } finally {
      answer()
      gatherings.release()
    }
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    await act(async () => router.history.back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
    expect(router.state.location.search).toEqual({ sections: '3' })
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(pressed()).toEqual(['Alto 3'])
    await settled({ router, queryClient })
    const loaded = requests.members
    await act(() => router.navigate({ to: '/members', search: { sections: '3' } }))
    await waitFor(() => expect(requests.members).toBe(loaded + 1))
  })

  it('loads the members again on "Members" in the menu that supersedes the last chip off during the session check', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    const { router, queryClient } = renderApp('/members?sections=3')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await settled({ router, queryClient })
    expect(requests.members).toBe(1)
    const entries = router.history.length
    await openMoreFilters()
    let answer!: () => void
    const answered = new Promise<void>((resolve) => {
      answer = resolve
    })
    let asked = false
    server.use(
      getCurrentSessionMockHandler(async () => {
        asked = true
        await answered
        return ada
      }),
    )
    await queryClient.invalidateQueries({ queryKey: sessionQueryOptions().queryKey, refetchType: 'none' })
    try {
      await userEvent.click(chip('Alto 3'))
      await waitFor(() => expect(asked).toBe(true))
      await followDestination('Members')
    } finally {
      answer()
    }
    await waitFor(() => expect(requests.members).toBe(2))
    await settled({ router, queryClient })
    expect(requests.members).toBe(2)
    expect(router.state.location.href).toBe('/members')
    expect(pressed()).toEqual([])
    expect(router.history.length).toBe(entries)
  })

  it('loads the members again on a chip that supersedes "Members" in the menu during the session check', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await settled({ router, queryClient })
    expect(requests.members).toBe(1)
    await openMoreFilters()
    let answer!: () => void
    const answered = new Promise<void>((resolve) => {
      answer = resolve
    })
    let asked = false
    server.use(
      getCurrentSessionMockHandler(async () => {
        asked = true
        await answered
        return ada
      }),
    )
    await queryClient.invalidateQueries({ queryKey: sessionQueryOptions().queryKey, refetchType: 'none' })
    const entries = router.history.length
    try {
      await followDestination('Members')
      await waitFor(() => expect(asked).toBe(true))
      await userEvent.click(chip('Alto 3'))
    } finally {
      answer()
    }
    await settled({ router, queryClient })
    expect(requests.members).toBe(2)
    expect(pressed()).toEqual(['Alto 3'])
    expect(router.state.location.search).toEqual({ sections: '3' })
    expect(router.history.length).toBe(entries)
  })

  it.each([
    ['a search that matches nothing', async () => userEvent.type(screen.getByLabelText('Search by name or mail address'), 'xyz')],
    ['"Show" that leaves nothing', async () => userEvent.click(screen.getByRole('radio', { name: 'Inactive' }))],
  ])('resets %s without a chip on and loads nothing', async (_setting, leaveNothing) => {
    signedIn([ada, clara], sectionList)
    const requests = counted([ada, clara], sectionList)
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    await settled({ router, queryClient })
    const entries = router.history.length
    await leaveNothing()
    let loads = 0
    onTestFinished(router.subscribe('onBeforeLoad', () => loads++))
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    await settled({ router, queryClient })
    expect(loads).toBe(0)
    expect(requests.members).toBe(1)
    expect(router.history.length).toBe(entries)
    expect(screen.getByLabelText<HTMLInputElement>('Search by name or mail address').value).toBe('')
    expect(screen.getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true')
    await followDestination('Members')
    await waitFor(() => expect(requests.members).toBe(2))
    await settled({ router, queryClient })
    expect(requests.members).toBe(2)
  })

  it('resets a chip of the address that names no chip on the page', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    const { router, queryClient } = renderApp('/members?sections=999')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await settled({ router, queryClient })
    const entries = router.history.length
    await userEvent.type(screen.getByLabelText('Search by name or mail address'), 'xyz')
    await userEvent.click(screen.getByRole('button', { name: 'Reset search and filters' }))
    await waitFor(() => expect(router.state.location.href).toBe('/members'))
    await settled({ router, queryClient })
    expect(requests.members).toBe(1)
    expect(screen.getByLabelText<HTMLInputElement>('Search by name or mail address').value).toBe('')
    expect(names()).toEqual(['Anna Alt', 'Berta Alt', 'Hanna Alt', 'Bruno Bass', 'Bodo Bass', 'Nora Ohne'])
    expect(router.history.length).toBe(entries)
  })

  it('skips the reload on a chip chosen after the reload of "Members" in the menu resolved and before its request answered', async () => {
    signedIn(sectioned, sectionList)
    let requests = 0
    let answer!: () => void
    const answered = new Promise<void>((resolve) => {
      answer = resolve
    })
    server.use(
      http.get('*/api/members', async () => {
        requests++
        if (requests === 2) await answered
        return HttpResponse.json(sectioned)
      }),
    )
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await settled({ router, queryClient })
    await openMoreFilters()
    const invalidations = vi.spyOn(QueryClient.prototype, 'invalidateQueries')
    try {
      await followDestination('Members')
      await waitFor(() => expect(requests).toBe(2))
      await waitFor(() => expect(router.state.status).toBe('idle'))
      await userEvent.click(chip('Alto 3'))
      await waitFor(() => {
        expect(router.state.status).toBe('idle')
        expect(router.state.resolvedLocation?.search).toEqual({ sections: '3' })
        expect(router.state.matches.at(-1)?.isFetching).toBe(false)
      })
      expect(requests).toBe(2)
    } finally {
      answer()
    }
    await settled({ router, queryClient })
    expect(requests).toBe(2)
    expect(invalidations.mock.calls.filter(([filters]) => filters?.queryKey?.[0] === getListMembersQueryKey()[0])).toHaveLength(1)
    expect(pressed()).toEqual(['Alto 3'])
    expect(router.state.location.search).toEqual({ sections: '3' })
  })

  it('loads nothing on chips after the reload of "Members" in the menu settled', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await settled({ router, queryClient })
    await followDestination('Members')
    await settled({ router, queryClient })
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3' }))
    await userEvent.click(chip('Bass 2'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3,5' }))
    await settled({ router, queryClient })
    expect(requests.members).toBe(2)
  })

  it('loads nothing on a chip chosen while another page loads', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    const gatherings = holdGatherings()
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await settled({ router, queryClient })
    await openMoreFilters()
    try {
      await followDestination('Gatherings')
      await gatherings.requested
      await userEvent.click(chip('Alto 3'))
      await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3' }))
    } finally {
      gatherings.release()
    }
    await settled({ router, queryClient })
    expect(requests.members).toBe(1)
    expect(screen.getByRole('link', { name: 'Anna Alt' })).toBeTruthy()
    expect(pressed()).toEqual(['Alto 3'])
    expect(screen.queryByRole('heading', { level: 1, name: 'Gatherings' })).toBeNull()
  })

  it('loads nothing on a chip after leaving the member list and coming back', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    server.use(getListGatheringsMockHandler(() => ({ upcoming: [], past: [], projects: [] })))
    const { router, queryClient } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await followDestination('Gatherings')
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    await followDestination('Members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await settled({ router, queryClient })
    const before = requests.members
    await openMoreFilters()
    await userEvent.click(chip('Alto 3'))
    await waitFor(() => expect(router.state.location.search).toEqual({ sections: '3' }))
    await settled({ router, queryClient })
    expect(requests.members).toBe(before)
  })

  it('loads the members again on Back and Forward within the member list', async () => {
    signedIn(sectioned, sectionList)
    const requests = counted(sectioned, sectionList)
    const { router, queryClient } = renderApp(createMemoryHistory({ initialEntries: ['/members?sections=3', '/members'], initialIndex: 1 }))
    await screen.findByRole('link', { name: 'Anna Alt' })
    await settled({ router, queryClient })
    expect(requests.members).toBe(1)
    await act(async () => router.history.back())
    await waitFor(() => expect(router.state.location.searchStr).toBe('?sections=3'))
    await waitFor(() => expect(requests.members).toBe(2))
    await settled({ router, queryClient })
    expect(requests.members).toBe(2)
    await act(async () => router.history.forward())
    await waitFor(() => expect(router.state.location.href).toBe('/members'))
    await waitFor(() => expect(requests.members).toBe(3))
    await settled({ router, queryClient })
    expect(requests.members).toBe(3)
  })

  it.each([
    ['an error status', () => new HttpResponse(null, { status: 500 })],
    ['no answer', () => HttpResponse.error()],
  ])('loads the members once when the reload on "Members" in the menu gets %s', async (_answer, failure) => {
    signedIn(sectioned, sectionList)
    const requests = failingReload(failure)
    const app = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    expect(requests.members).toBe(1)
    await followDestination('Members')
    await warningAbovePage()
    expect(screen.getByRole('link', { name: 'Anna Alt' })).toBeTruthy()
    await settled(app)
    expect(requests.members).toBe(2)
  })
})

const manyAltos: Member[] = many(80).map((member, index) =>
  Object.assign(member, { firstName: index % 10 === 0 ? 'Otto' : 'Hanna', sectionId: index < 70 ? 3 : 5 }),
)

function searchField(): HTMLInputElement {
  return screen.getByLabelText<HTMLInputElement>('Search by name or mail address')
}

function chosenStatus(): string | null {
  return within(screen.getByRole('radiogroup')).getByRole('radio', { checked: true }).textContent
}

async function openAltosOnPage2() {
  wideContainers()
  signedIn(manyAltos, sectionList, [])
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const app = renderApp('/members')
  await screen.findByRole('link', { name: 'Otto M001' })
  await userEvent.click(chip('Alto 70'))
  await waitFor(() => expect(app.router.state.location.search).toEqual({ sections: '3' }))
  await userEvent.click(screen.getByRole('radio', { name: 'Active' }))
  await userEvent.type(searchField(), 'an')
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(visibleCount().textContent).toBe('26 to 28 of 28 active members')
  return app
}

async function openMember(name: string) {
  await userEvent.click(screen.getByRole('link', { name }))
  await screen.findByRole('heading', { level: 1, name: `Edit ${name}` })
}

type RenderedApp = Pick<ReturnType<typeof renderApp>, 'router'>

function listState({ router }: RenderedApp) {
  return {
    path: router.state.location.pathname,
    sections: router.state.location.search.sections,
    chips: pressed(),
    search: searchField().value,
    show: chosenStatus(),
    count: visibleCount().textContent,
  }
}

const altosOnPage2 = { path: '/members', sections: '3', chips: ['Alto 70'], search: 'an', show: 'Active', count: '26 to 28 of 28 active members' }

function unfiltered(count: string) {
  return { path: '/members', sections: undefined, chips: [], search: '', show: 'All', count }
}

async function chooseInHeader(name: string) {
  await userEvent.click(within(await screen.findByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name }))
}

async function fillAndSaveNewMember() {
  await userEvent.type(await screen.findByLabelText('First name'), 'Clara')
  await userEvent.type(screen.getByLabelText('Last name'), 'Schumann')
  await userEvent.type(screen.getByLabelText('Mail address'), 'clara@example.org')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
}

async function cancelForm() {
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
  await screen.findByRole('heading', { level: 1, name: 'Members' })
}

async function deleteOnlyMemberWithoutSectionOnPage2() {
  wideContainers()
  let members: Member[] = many(60).map((member, index) => Object.assign(member, { sectionId: index < 59 ? 3 : null }))
  signedIn(members, sectionList, [])
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  server.use(
    getListMembersMockHandler(() => members),
    http.delete('*/api/members/159', () => {
      members = members.slice(0, 59)
      return new HttpResponse(null, { status: 204 })
    }),
    http.post('*/api/members', () => {
      members = [...members, clara]
      return HttpResponse.json(clara, { status: 201 })
    }),
  )
  const app = renderApp('/members?sections=3,none')
  await screen.findByRole('link', { name: 'Member M001' })
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await act(() => app.router.navigate({ to: '/members/$memberId', params: { memberId: '159' } }))
  await screen.findByRole('heading', { level: 1, name: 'Edit Member M060' })
  await confirmQuestion('Delete member')
  await screen.findByText('Member M060 was deleted.')
  return app
}

describe('kept state of the member list', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps search, "Show", chips and page on Back in the browser', async () => {
    const app = await openAltosOnPage2()
    await openMember('Hanna M065')
    act(() => app.router.history.back())
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    expect(listState(app)).toEqual(altosOnPage2)
  })

  it('follows the chips of an older entry on Back and shows page 1', async () => {
    wideContainers()
    signedIn(manyAltos, sectionList, [])
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { router } = renderApp('/members')
    await screen.findByRole('link', { name: 'Otto M001' })
    await openMember('Hanna M002')
    await cancelForm()
    await userEvent.click(chip('Alto 70'))
    await userEvent.type(searchField(), 'an')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(visibleCount().textContent).toBe('26 to 50 of 63 members')
    act(() => router.history.back())
    await screen.findByRole('heading', { level: 1, name: 'Edit Hanna M002' })
    act(() => router.history.back())
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    expect(router.state.location.href).toBe('/members')
    expect(searchField().value).toBe('an')
    expect(pressed()).toEqual([])
    expect(visibleCount().textContent).toBe('1 to 25 of 72 members')
  })

  it('shows the last page that exists after a deletion empties the page', async () => {
    const members = many(26)
    signedIn(members, [], [])
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    server.use(
      getListMembersMockHandler(() => [...members]),
      http.delete('*/api/members/125', () => {
        members.pop()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderApp('/members')
    await screen.findByRole('link', { name: 'Member M001' })
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await openMember('Member M026')
    await confirmQuestion('Delete member')
    await screen.findByText('Member M026 was deleted.')
    expect(visibleCount().textContent).toBe('1 to 25 of 25 members')
    expect(names()).toHaveLength(25)
    expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull()
    expect(deutsch('members-range', { first: 1, last: 25, total: 25, filter: 'all' })).toBe('1 bis 25 von 25 Mitgliedern')
  })

  it('shows the last page that exists after a save shortens the filtered list, and turns from there', async () => {
    let members = many(51).map((member) => Object.assign(member, { active: true }))
    signedIn(members, [], [])
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    server.use(
      getListMembersMockHandler(() => members),
      http.put('*/api/members/150', () => {
        members = members.map((member) => (member.id === 150 ? { ...member, active: false } : member))
        return HttpResponse.json(members.at(-1))
      }),
    )
    renderApp('/members')
    await screen.findByRole('link', { name: 'Member M001' })
    await userEvent.click(screen.getByRole('radio', { name: 'Active' }))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await openMember('Member M051')
    await userEvent.click(screen.getByLabelText('Active'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Page 2 of 2')).toBeTruthy()
    expect(visibleCount().textContent).toBe('26 to 50 of 50 active members')
    expect(deutsch('paging-page', { page: 2, pages: 2 })).toBe('Seite 2 von 2')
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(screen.getByText('Page 1 of 2')).toBeTruthy()
  })

  it('stays on the page it fell back to when a new member brings the emptied page back', async () => {
    let members = many(26)
    signedIn(members, [], [])
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    server.use(
      getListMembersMockHandler(() => members),
      http.delete('*/api/members/125', () => {
        members = members.slice(0, 25)
        return new HttpResponse(null, { status: 204 })
      }),
      http.post('*/api/members', () => {
        members = [...members, clara]
        return HttpResponse.json(clara, { status: 201 })
      }),
    )
    renderApp('/members')
    await screen.findByRole('link', { name: 'Member M001' })
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await openMember('Member M026')
    await confirmQuestion('Delete member')
    await screen.findByText('Member M026 was deleted.')
    await userEvent.click(screen.getByRole('link', { name: 'Add member' }))
    await fillAndSaveNewMember()
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    expect(visibleCount().textContent).toBe('1 to 25 of 26 members')
  })

  it('keeps the page when the deletion of the last member without a section removes the chip "No section"', async () => {
    await deleteOnlyMemberWithoutSectionOnPage2()
    expect(pressed()).toEqual(['Alto 59'])
    expect(visibleCount().textContent).toBe('26 to 50 of 59 members')
  })

  it('leaves the chip "No section" off when a new member brings it back', async () => {
    const { router } = await deleteOnlyMemberWithoutSectionOnPage2()
    await userEvent.click(screen.getByRole('link', { name: 'Add member' }))
    await fillAndSaveNewMember()
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    expect(chip('No section 1')).toBeTruthy()
    expect(pressed()).toEqual(['Alto 59'])
    expect(router.state.location.search.sections).toBe('3')
    expect(visibleCount().textContent).toBe('26 to 50 of 59 members')
  })

  it('keeps the chips of its address on "Cancel" after a failed load', async () => {
    wideContainers()
    signedIn(sectioned, sectionList)
    server.use(http.get('*/api/organizers', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/members?sections=3')
    await screen.findByRole('button', { name: 'Try again' })
    await userEvent.click(screen.getByRole('link', { name: 'Add member' }))
    await cancelForm()
    expect(router.state.location.search.sections).toBe('3')
  })

  it('brings no earlier chips back on "Cancel" after a failed load without chips', async () => {
    wideContainers()
    signedIn(sectioned, sectionList)
    const { router, queryClient } = renderApp('/members?sections=3')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await userEvent.click(screen.getByRole('link', { name: 'Add member' }))
    await screen.findByLabelText('First name')
    server.use(http.get('*/api/organizers', () => new HttpResponse(null, { status: 500 })))
    queryClient.removeQueries({ queryKey: getListOrganizersQueryKey() })
    await act(() => router.navigate({ to: '/members' }))
    await screen.findByRole('button', { name: 'Try again' })
    await userEvent.click(screen.getByRole('link', { name: 'Add member' }))
    await cancelForm()
    expect(router.state.location.href).toBe('/members')
  })

  it('keeps the search out of every address, state of the history and storage of the browser', async () => {
    signedIn()
    const history = createMemoryHistory({ initialEntries: ['/members'] })
    const visited: string[] = []
    history.subscribe(({ location }) => visited.push(JSON.stringify(location)))
    renderApp(history)
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    await userEvent.type(searchField(), 'lovelace')
    await openMember('Ada Lovelace')
    await cancelForm()
    expect(searchField().value).toBe('lovelace')
    expect(visited).toHaveLength(2)
    expect(visited.join().toLowerCase()).not.toContain('lovelace')
    expect(JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).toLowerCase()).not.toContain('lovelace')
  })

  it('starts again on "Members" in the header from the form of a member', async () => {
    const app = await openAltosOnPage2()
    await openMember('Hanna M065')
    await chooseInHeader('Members')
    await waitFor(() => expect(listState(app)).toEqual(unfiltered('1 to 25 of 80 members')))
  })

  it('starts again on "Members" in the header from the open member list', async () => {
    const app = await openAltosOnPage2()
    await chooseInHeader('Members')
    await waitFor(() => expect(listState(app)).toEqual(unfiltered('1 to 25 of 80 members')))
  })

  it('starts again on "Members" in the header without a chip in the address', async () => {
    wideContainers()
    signedIn(manyAltos, sectionList, [])
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const app = renderApp('/members')
    await screen.findByRole('link', { name: 'Otto M001' })
    await userEvent.click(screen.getByRole('radio', { name: 'Active' }))
    await userEvent.type(searchField(), 'an')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(visibleCount().textContent).toBe('26 to 32 of 32 active members')
    await chooseInHeader('Members')
    await waitFor(() => expect(listState(app)).toEqual(unfiltered('1 to 25 of 80 members')))
  })

  it.each(['Control', 'Meta'])('keeps the search of this tab on a click on "Members" in the header with %s', async (key) => {
    wideContainers()
    signedIn()
    renderApp('/members')
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    await userEvent.type(searchField(), 'an')
    const link = within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: 'Members' })
    document.addEventListener('click', (event) => event.preventDefault(), { once: true })
    const user = userEvent.setup()
    await user.keyboard(`{${key}>}`)
    await user.click(link)
    expect(searchField().value).toBe('an')
  })

  it('opens the unfiltered list on "Cancel" in a form opened by its address', async () => {
    wideContainers()
    signedIn(manyAltos, sectionList, [])
    const app = renderApp('/members/101')
    await cancelForm()
    await waitFor(() => expect(listState(app)).toEqual(unfiltered('1 to 25 of 80 members')))
  })

  it('forgets the search once another page shows', async () => {
    wideContainers()
    signedIn([...manyAltos, ada], sectionList, [])
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    const app = renderApp('/members')
    await screen.findByRole('link', { name: 'Otto M001' })
    await userEvent.type(searchField(), 'an')
    await chooseInHeader('Gatherings')
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    await userEvent.click(screen.getByRole('button', { name: 'Account of Ada Lovelace' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'My member entry' }))
    await cancelForm()
    await waitFor(() => expect(listState(app)).toEqual(unfiltered('1 to 25 of 81 members')))
  })

  it('opens only the members without a section from the list of sections after a search', async () => {
    wideContainers()
    signedIn(sectioned, sectionList)
    const { router } = renderApp('/members')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await userEvent.type(searchField(), 'an')
    await act(() => router.navigate({ to: '/settings/sections' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Show these' }))
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    expect(searchField().value).toBe('')
    expect(pressed()).toEqual(['No section 1'])
    expect(names()).toEqual(['Nora Ohne'])
  })

  it.each([
    [
      'a sign-out',
      async () => {
        await userEvent.click(screen.getByRole('button', { name: 'Account of Ada Lovelace' }))
        await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
      },
    ],
    [
      'an answer with status 401',
      async () => {
        server.use(http.put('*/api/members/:id', () => new HttpResponse(null, { status: 401 })))
        await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      },
    ],
  ])('shows the next organizer in the same tab nothing of the list after %s', async (_end, endSession) => {
    const app = await openAltosOnPage2()
    await openMember('Hanna M065')
    let signedOut = false
    server.use(
      http.get('*/api/session', () => (signedOut ? new HttpResponse(null, { status: 401 }) : HttpResponse.json(ada))),
      http.delete('*/api/session', () => {
        signedOut = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await endSession()
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    signedOut = false
    await app.queryClient.resetQueries({ queryKey: sessionQueryOptions().queryKey })
    await act(() => app.router.navigate({ to: '/members' }))
    await waitFor(() => expect(listState(app)).toEqual(unfiltered('1 to 25 of 80 members')))
  })
})

async function openWithOneMemberWithoutSection(at: string | ReturnType<typeof createMemoryHistory>, firstRow = 'Member M001') {
  wideContainers()
  const altos = many(59).map((member) => Object.assign(member, { sectionId: 3 }))
  const last: Member = { ...ada, id: 159, firstName: 'Member', lastName: 'M060', mail: 'm60@example.org', sectionId: null }
  let members = [...altos, last]
  const requests = { members: 0 }
  signedIn(members, sectionList, [])
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  server.use(
    getListMembersMockHandler(() => {
      requests.members++
      return members
    }),
    http.delete('*/api/members/159', () => {
      members = altos
      return new HttpResponse(null, { status: 204 })
    }),
    http.put('*/api/members/159', async ({ request }) => {
      const changed = { ...last, ...((await request.json()) as MemberChange) }
      members = [...altos, changed]
      return HttpResponse.json(changed)
    }),
  )
  const app = renderApp(at)
  await screen.findByRole('link', { name: firstRow })
  const reloadWith = (next: Member[]) => {
    members = next
    return act(() => app.queryClient.refetchQueries({ queryKey: getListMembersQueryKey() }))
  }
  return {
    ...app,
    requests,
    reloadWithoutLast: () => reloadWith(altos),
    reloadWithLast: () => reloadWith([...altos, last]),
  }
}

async function openMemberWithOnlyNoSectionOn() {
  const app = await openWithOneMemberWithoutSection('/members')
  await userEvent.click(chip('No section 1'))
  await waitFor(() => expect(app.router.state.location.search).toEqual({ sections: 'none' }))
  await openMember('Member M060')
  return app
}

describe('address of the member list without the chip "No section" that is gone', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('drops only "none" on the open list and keeps page, history and focus without a request', async () => {
    const app = await openWithOneMemberWithoutSection('/members?sections=3,none,999')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    const entries = app.router.history.length
    searchField().focus()
    await app.reloadWithoutLast()
    await settled(app)
    expect(app.router.state.location.search.sections).toBe('3,999')
    expect(pressed()).toEqual(['Alto 59'])
    expect(visibleCount().textContent).toBe('26 to 50 of 59 members')
    expect(app.router.history.length).toBe(entries)
    expect(document.activeElement).toBe(searchField())
    expect(app.requests.members).toBe(2)
  })

  it('shows the chip turned off and keeps the page when it appears again on the open list', async () => {
    const app = await openWithOneMemberWithoutSection('/members?sections=3,none')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await app.reloadWithoutLast()
    await settled(app)
    await app.reloadWithLast()
    await settled(app)
    expect(chip('No section 1')).toBeTruthy()
    expect(pressed()).toEqual(['Alto 59'])
    expect(app.router.state.location.search.sections).toBe('3')
    expect(visibleCount().textContent).toBe('26 to 50 of 59 members')
  })

  it('leaves the chip off after a load that failed once the chip was gone', async () => {
    const app = await deleteOnlyMemberWithoutSectionOnPage2()
    await settled(app)
    server.use(http.get('*/api/organizers', () => new HttpResponse(null, { status: 500 })))
    await act(() => app.queryClient.resetQueries({ queryKey: getListOrganizersQueryKey() }))
    await screen.findByRole('button', { name: 'Try again' })
    expect(screen.queryByRole('toolbar', { name: 'Sections' })).toBeNull()
    server.use(getListOrganizersMockHandler([]))
    await userEvent.click(screen.getByRole('link', { name: 'Add member' }))
    await fillAndSaveNewMember()
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    await settled(app)
    expect(chip('No section 1')).toBeTruthy()
    expect(pressed()).toEqual(['Alto 59'])
    expect(app.router.state.location.search.sections).toBe('3')
    expect(visibleCount().textContent).toBe('26 to 50 of 59 members')
  })

  it('returns to the plain address after the deletion of the only member of the only chip and focuses the alert', async () => {
    const app = await openMemberWithOnlyNoSectionOn()
    await confirmQuestion('Delete member')
    const alert = await screen.findByText('Member M060 was deleted.')
    await settled(app)
    expect(app.router.state.location.href).toBe('/members')
    expect(pressed()).toEqual([])
    expect(screen.getByText('Member M060 was deleted.')).toBe(alert)
    expect(document.activeElement).toBe(alert.closest('[data-slot="alert"]'))
  })

  it('returns to the plain address after the only member of the only chip got a section', async () => {
    const app = await openMemberWithOnlyNoSectionOn()
    await chooseOption(await screen.findByLabelText('Section'), 'Bass')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    await settled(app)
    expect(app.router.state.location.href).toBe('/members')
    expect(chips()).toEqual(['Alto 59', 'Bass 1', 'Tenor 0'])
    expect(pressed()).toEqual([])
  })

  it('shows the chip turned off and keeps the page when it appears again after the return', async () => {
    const app = await openMemberWithOnlyNoSectionOn()
    await confirmQuestion('Delete member')
    await screen.findByText('Member M060 was deleted.')
    await settled(app)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await app.reloadWithLast()
    await settled(app)
    expect(chip('No section 1')).toBeTruthy()
    expect(pressed()).toEqual([])
    expect(app.router.state.location.href).toBe('/members')
    expect(visibleCount().textContent).toBe('26 to 50 of 60 members')
  })

  it('drops "none" of a link while every member has a section', async () => {
    wideContainers()
    signedIn(sectioned.filter((member) => member.sectionId !== null), sectionList)
    const app = renderApp('/members?sections=none')
    await screen.findByRole('link', { name: 'Anna Alt' })
    await settled(app)
    expect(app.router.state.location.href).toBe('/members')
    expect(pressed()).toEqual([])
    expect(names()).toHaveLength(5)
  })

  it('opens the page the organizer chose when the chip disappears while that page loads', async () => {
    const app = await openWithOneMemberWithoutSection('/members?sections=none', 'Member M060')
    const gatherings = holdGatherings()
    try {
      await chooseInHeader('Gatherings')
      await gatherings.requested
      await app.reloadWithoutLast()
      await act(resultRendered)
      expect(chips()).toEqual(['Alto 59', 'Bass 0', 'Tenor 0'])
      expect(app.router.state.location.pathname).toBe('/gatherings')
    } finally {
      gatherings.release()
    }
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(app.router.state.location.pathname).toBe('/gatherings')
  })

  it('waits for the reload on Back to an entry with "none" and turns the chip on that it brings', async () => {
    const app = await openWithOneMemberWithoutSection(createMemoryHistory({ initialEntries: ['/members?sections=none', '/members'], initialIndex: 1 }))
    await app.reloadWithoutLast()
    await settled(app)
    const reload = heldRequest('*/api/members')
    server.use(reload.handler)
    act(() => app.router.history.back())
    await reload.asked()
    await waitFor(() => expect(app.router.state.status).toBe('idle'))
    await act(resultRendered)
    expect(app.router.state.location.search.sections).toBe('none')
    await act(async () => reload.answer(HttpResponse.json(sectioned)))
    await settled(app)
    expect(app.router.state.location.search.sections).toBe('none')
    expect(pressed()).toEqual(['No section 1'])
  })

  it('keeps "none" on Back when the reload fails and turns the chip on that "Try again" brings', async () => {
    const app = await openWithOneMemberWithoutSection(createMemoryHistory({ initialEntries: ['/members?sections=none', '/members'], initialIndex: 1 }))
    await app.reloadWithoutLast()
    await settled(app)
    server.use(http.get('*/api/members', () => new HttpResponse(null, { status: 500 })))
    act(() => app.router.history.back())
    const warning = await warningAbovePage()
    await settled(app)
    expect(app.router.state.location.search.sections).toBe('none')
    server.use(getListMembersMockHandler(sectioned))
    await userEvent.click(retryIn(warning))
    await waitFor(() => expect(pressed()).toEqual(['No section 1']))
    expect(app.router.state.location.search.sections).toBe('none')
  })

  it('leaves the open dialog "Menu" and its focus alone', async () => {
    signedIn(sectioned, sectionList)
    const app = renderApp('/members?sections=none')
    await screen.findByRole('link', { name: 'Nora Ohne' })
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    const dialog = await screen.findByRole('dialog', { name: 'Menu' })
    const focused = document.activeElement
    expect(dialog.contains(focused)).toBe(true)
    server.use(getListMembersMockHandler(sectioned.filter((member) => member.sectionId !== null)))
    await act(() => app.queryClient.refetchQueries({ queryKey: getListMembersQueryKey() }))
    await settled(app)
    expect(app.router.state.location.href).toBe('/members')
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBe(dialog)
    expect(document.activeElement).toBe(focused)
  })

  it('closes the dialog "Menu" that opened while the list with the chosen chip was still loading', async () => {
    signedIn(sectioned, sectionList)
    const app = renderApp('/members')
    await screen.findByRole('link', { name: 'Nora Ohne' })
    await openMoreFilters()
    const session = heldRequest('*/api/session')
    server.use(session.handler)
    await app.queryClient.invalidateQueries({ queryKey: ['/api/session'], refetchType: 'none' })
    await userEvent.click(chip('No section 1'))
    await session.asked()
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(await screen.findByRole('dialog', { name: 'Menu' })).toBeTruthy()
    await act(async () => session.answer(HttpResponse.json(ada)))
    await settled(app)
    expect(app.router.state.location.search.sections).toBe('none')
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull()
  })
})

function answeringSaves() {
  server.use(
    http.put('*/api/members/:id', async ({ request, params }) => HttpResponse.json({ id: Number(params.id), ...((await request.json()) as MemberChange) })),
    http.post('*/api/members', async ({ request }) => HttpResponse.json({ id: 999, ...((await request.json()) as MemberChange) }, { status: 201 })),
  )
}

async function chooseParentPage() {
  await userEvent.click(within(screen.getByRole('navigation', { name: 'Parent pages' })).getByRole('link', { name: 'Members' }))
}

const altosWithoutOne = { ...altosOnPage2, chips: ['Alto 69'], count: '26 to 27 of 27 active members' }

describe('ways back to the member list', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    ['"Cancel"', cancelForm],
    [
      '"Save"',
      async () => {
        answeringSaves()
        await chooseOption(screen.getByLabelText('Language of mail'), 'Deutsch')
        await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      },
    ],
    ['"Members" in the breadcrumbs', chooseParentPage],
  ])('keeps search, "Show", chips and page on %s in the form of a member', async (_way, leave) => {
    const app = await openAltosOnPage2()
    await openMember('Hanna M065')
    await leave()
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    expect(listState(app)).toEqual(altosOnPage2)
  })

  it.each([
    ['"Cancel"', cancelForm],
    [
      '"Save"',
      async () => {
        answeringSaves()
        await fillAndSaveNewMember()
      },
    ],
    ['"Members" in the breadcrumbs', chooseParentPage],
  ])('keeps search, "Show", chips and page on %s in the form of a new member', async (_way, leave) => {
    const app = await openAltosOnPage2()
    await userEvent.click(screen.getByRole('link', { name: 'Add member' }))
    await screen.findByLabelText('First name')
    await leave()
    await screen.findByRole('heading', { level: 1, name: 'Members' })
    expect(listState(app)).toEqual(altosOnPage2)
  })

  it('keeps search, "Show", chips and page after a deletion and focuses its alert', async () => {
    const app = await openAltosOnPage2()
    await openMember('Hanna M065')
    server.use(
      getListMembersMockHandler(manyAltos.filter(({ lastName }) => lastName !== 'M065')),
      http.delete('*/api/members/:id', () => new HttpResponse(null, { status: 204 })),
    )
    await confirmQuestion('Delete member')
    const alert = await screen.findByText('Hanna M065 was deleted.')
    await waitFor(() => expect(document.activeElement).toBe(alert.closest('[data-slot="alert"]')))
    expect(listState(app)).toEqual(altosWithoutOne)
  })

  it.each([
    ['before the form opens', false],
    ['while the form is open', true],
  ])('keeps search and chips when the member is gone %s', async (_moment, opened) => {
    const app = await openAltosOnPage2()
    if (opened) await openMember('Hanna M065')
    server.use(getListMembersMockHandler(manyAltos.filter(({ lastName }) => lastName !== 'M065')))
    if (opened) await act(() => app.queryClient.refetchQueries({ queryKey: getListMembersQueryKey() }))
    else {
      await app.queryClient.invalidateQueries({ queryKey: getListMembersQueryKey(), refetchType: 'none' })
      await userEvent.click(screen.getByRole('link', { name: 'Hanna M065' }))
      await screen.findByText('Perhaps the member was deleted.')
    }
    await userEvent.click(await screen.findByRole('link', { name: 'To the members' }))
    await waitFor(() => expect(listState(app)).toEqual(altosWithoutOne))
  })
})

async function saveNew(values: Record<'First name' | 'Last name' | 'Mail address', string>, answer: () => Response = () => HttpResponse.json(clara, { status: 201 })) {
  signedIn()
  const requests: string[] = []
  server.use(
    http.post('*/api/members', () => {
      requests.push('add')
      return answer()
    }),
  )
  renderApp('/members/new')
  await screen.findByLabelText('First name')
  for (const [label, value] of Object.entries(values)) fireEvent.change(screen.getByLabelText(label), { target: { value } })
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  return requests
}

describe('check of the form of a member before the request', () => {
  const valid = { 'First name': 'Clara', 'Last name': 'Schumann', 'Mail address': 'clara@example.org' }
  const incomplete = 'This mail address is incomplete. Enter an address such as name@example.org.'

  it.each([
    ['Last name', '', 'Fill in this field.'],
    ['First name', 'x'.repeat(101), 'This is too long.'],
    ['First name', 'Cla\u0007ra', 'This value is not valid.'],
    ['Mail address', '', 'Fill in this field.'],
    ['Mail address', `${'x'.repeat(243)}@example.org`, 'This is too long.'],
    ['Mail address', 'clara.example.org', incomplete],
    ['Mail address', '@example.org', incomplete],
  ])('refuses the field "%s" with the value "%s"', async (label, value, text) => {
    const requests = await saveNew({ ...valid, [label]: value })
    const field = screen.getByLabelText(label)
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(descriptionOf(field)).toBe(text)
    expect(requests).toEqual([])
  })

  it('names every refused field and moves the focus to the first', async () => {
    await saveNew({ ...valid, 'First name': '', 'Last name': '' })
    const first = screen.getByLabelText('First name')
    await waitFor(() => expect(document.activeElement).toBe(first))
    expect(descriptionOf(first)).toBe('Fill in this field.')
    expect(descriptionOf(screen.getByLabelText('Last name'))).toBe('Fill in this field.')
  })

  it('leaves the rest of an address to the server', async () => {
    const requests = await saveNew({ ...valid, 'Mail address': 'clara@@example.org' }, () => HttpResponse.json({ errors: [{ field: 'mail', code: 'invalid' }] }, { status: 422 }))
    expect(await screen.findByText(incomplete)).toBeTruthy()
    expect(requests).toEqual(['add'])
  })

  it('drops the refusal of the role once the member is active', async () => {
    signedIn()
    renderApp('/members/1')
    const active = await screen.findByRole('checkbox', { name: 'Active' })
    await userEvent.click(active)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const role = screen.getByRole('checkbox', { name: 'Organizer' })
    await waitFor(() => expect(role.getAttribute('aria-invalid')).toBe('true'))
    await userEvent.click(active)
    await waitFor(() => expect(role.getAttribute('aria-invalid')).toBeNull())
  })

  it('keeps the refusal of the last organizer while only "Active" changes', async () => {
    signedIn()
    recordingSaves(() => refusedRole('lastOrganizer'))
    renderApp('/members/1')
    const role = await screen.findByRole('checkbox', { name: 'Organizer' })
    await userEvent.click(role)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The instance needs at least one active organizer.')).toBeTruthy()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Active' }))
    await act(async () => undefined)
    expect(screen.getByText('The instance needs at least one active organizer.')).toBeTruthy()
    expect(role.getAttribute('aria-invalid')).toBe('true')
  })

  it('tells which fields are required and marks no choice as optional', async () => {
    signedIn([johannes, ada, clara], [{ id: 1, name: 'Alto' }])
    renderApp('/members/2')
    await screen.findByLabelText('First name')
    const required = screen.getAllByRole<HTMLInputElement>('textbox').map((field) => [field.labels?.[0]?.textContent, field.ariaRequired, field.required, field.ariaInvalid])
    expect(required).toEqual(['First name', 'Last name', 'Mail address'].map((label) => [label, 'true', false, null]))
    expect(await screen.findByLabelText('Section')).toBeTruthy()
    expect(screen.queryByText(/\(optional\)/)).toBeNull()
  })
})

describe('refused save of a member', () => {
  it('names a refused language at its field and keeps every value', async () => {
    signedIn()
    server.use(http.put('*/api/members/2', () => refusal('language', 'invalid')))
    const { container, switchTo } = renderApp('/members/2')
    await rename('Last name', 'Wieck')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const language = screen.getByLabelText('Language of mail')
    await waitFor(() => expect(document.activeElement).toBe(language))
    expect(language.getAttribute('aria-invalid')).toBe('true')
    expect(descriptionOf(language)).toBe('This language is not available. Choose another one.')
    expect(screen.getByLabelText<HTMLInputElement>('Last name').value).toBe('Wieck')
    expect(await violations(container)).toEqual([])
    switchTo('de')
    expect(descriptionOf(language)).toBe('Diese Sprache gibt es hier nicht. Wähle eine andere.')
    expect(document.activeElement).toBe(language)
  })

  it.each([
    ['a deleted member', gone, 'This member no longer exists.'],
    ['a refusal without a reason', withoutReason, notAcceptedInForm],
  ])('names %s and returns the focus to "Save"', async (_, answer, text) => {
    signedIn()
    server.use(http.put('*/api/members/2', answer))
    renderApp('/members/2')
    const save = await screen.findByRole('button', { name: 'Save' })
    await userEvent.click(save)
    expect((await screen.findByText(text)).closest('[role="alert"]')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(save))
  })

  it('names a deleted member in the open dialog about the links', async () => {
    signedIn()
    askingAboutLinks(1, gone)
    renderApp('/members/2')
    const dialog = await openLinksQuestion()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and send new links' }))
    const alert = await within(dialog).findByText('This member no longer exists.')
    expect(within(alert).getByRole('link', { name: 'To the members' }).getAttribute('href')).toBe('/members')
  })

  it('keeps the refusal of the server at the role when the active member changes', async () => {
    signedIn()
    recordingSaves(() => refusedRole('lastOrganizer'))
    renderApp('/members/1')
    const role = await screen.findByRole('checkbox', { name: 'Organizer' })
    await userEvent.click(role)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(descriptionOf(role)).toBe('The instance needs at least one active organizer.'))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Active' }))
    expect(descriptionOf(role)).toBe('The instance needs at least one active organizer.')
  })
})

describe('sign of a running request', () => {
  showSignsAtOnce()

  it.each([
    ['an answer with a fault', () => new HttpResponse(null, { status: 500 })],
    ['a lost connection', () => HttpResponse.error()],
  ])('keeps "Try again" with the focus while the list loads again after %s', async (_, failed) => {
    signedIn()
    server.use(http.get('*/api/members', failed))
    renderApp('/members')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    const answer = holdAnswer('get', '*/api/members')
    await userEvent.click(retry)
    await waitFor(() => expect(spinningControls()).toEqual([retry]))
    expect(isLocked(retry)).toBe(true)
    expect(document.activeElement).toBe(retry)
    await answer(HttpResponse.json([clara]))
    expect(await screen.findByRole('link', { name: 'Clara Schumann' })).toBeTruthy()
  })

  it('keeps the colours and the focus of "Save" and disables the fields and "Cancel" while a member is saved', async () => {
    signedIn()
    const answer = holdAnswer('put', '*/api/members/2')
    const { router } = renderApp('/members/2')
    const save = await screen.findByRole('button', { name: 'Save' })
    await userEvent.click(save)
    await waitFor(() => expect(spinningControls()).toEqual([save]))
    expect(isLocked(save)).toBe(true)
    expect(document.activeElement).toBe(save)
    expect(screen.getByLabelText('Last name').matches(':disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Cancel' }).matches(':disabled')).toBe(true)
    await answer(HttpResponse.json(clara))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
  })

  it('moves the focus from "Last name" to "Save" on Enter', async () => {
    signedIn()
    const answer = holdAnswer('put', '*/api/members/2')
    const { router } = renderApp('/members/2')
    await userEvent.type(await screen.findByLabelText('Last name'), '{Enter}')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' })))
    await answer(HttpResponse.json(clara))
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'))
  })

  it('shows the sign on "Save" until the list of members shows', async () => {
    signedIn()
    server.use(http.put('*/api/members/2', () => HttpResponse.json(clara)))
    renderApp('/members/2')
    const save = await screen.findByRole('button', { name: 'Save' })
    const list = heldRequest('*/api/members')
    server.use(list.handler)
    await userEvent.click(save)
    await list.asked()
    expect(spinningControls()).toEqual([save])
    expect(isLocked(save)).toBe(true)
    list.answer(HttpResponse.json([clara]))
    await screen.findByRole('link', { name: 'Clara Schumann' })
    expect(spinningControls()).toEqual([])
  })
})
