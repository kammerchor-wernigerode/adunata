// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getListSectionsQueryKey, getReadSettingsQueryKey, type readSettingsResponse } from '@/api/generated/api'
import { getCurrentSessionMockHandler, getListGatheringsMockHandler, getListMembersMockHandler, getListSectionsMockHandler } from '@/api/generated/api.msw'
import type { FieldError, InstanceSettings, Member, Setting, SettingChanges } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import { resultRendered } from '@/lib/resultRendered'
import { availableData } from '@/lib/source'
import { notAcceptedInForm } from '@/testing/answers'
import { closeQuestion, pressWithFocusOnBody, renderApp, violations } from '@/testing/app'
import { heldRequest } from '@/testing/heldRequest'
import { setupApiServer } from '@/testing/server'
import { lastStateWarnings, warningAbovePage, warningBelow } from '@/testing/lastState'
import { isLocked } from '@/testing/signs'
import { wideContainers } from '@/testing/wideContainers'

const server = setupApiServer()

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }

const defaults: Record<string, string> = {
  'localization.default-language': 'en',
  'retention.comment-days': '30',
  'retention.response-days': '365',
}

const changeable = ['ensemble.name', 'contact.mail', 'legal.privacy-url', 'legal.imprint-url', ...Object.keys(defaults)]

const ofTheStart: Record<string, string> = {
  'http.public-url': 'https://adunata.example.org',
  'localization.time-zone': 'Europe/Berlin',
  'mail.sender': 'Adunata <adunata@example.org>',
  'mail.retry-hours': '48',
  'smtp.host': 'mail.example.org',
  'smtp.port': '587',
  'smtp.encryption': 'starttls',
  'smtp.username': 'adunata',
}

type Instance = { stored?: Record<string, string>; locked?: Record<string, string>; mailPasswordSet?: boolean; refusals?: (FieldError[] | 500)[] }

function instance({ stored = {}, locked = {}, mailPasswordSet = true, refusals = [] }: Instance = {}) {
  const database = { ...stored }
  const requests: SettingChanges['changes'][] = []
  const setting = (key: string): Setting => {
    if (key in locked) return { key, value: locked[key], default: defaults[key], source: 'operator' }
    if (key in database) return { key, value: database[key], default: defaults[key], source: 'database' }
    return { key, value: defaults[key], default: defaults[key], source: 'default' }
  }
  const settings = (): InstanceSettings => ({
    settings: [...changeable.map(setting), ...Object.entries(ofTheStart).map(([key, value]): Setting => ({ key, value, source: 'operator' }))],
    mailPasswordSet,
  })
  server.use(
    getCurrentSessionMockHandler(ada),
    getListMembersMockHandler([]),
    getListSectionsMockHandler([]),
    http.get('*/api/legal-links', () => HttpResponse.json({ ensembleName: database['ensemble.name'], privacyUrl: database['legal.privacy-url'], imprintUrl: database['legal.imprint-url'] })),
    http.get('*/api/settings', () => HttpResponse.json(settings())),
    http.patch('*/api/settings', async ({ request }) => {
      const { changes } = (await request.json()) as SettingChanges
      requests.push(changes)
      const refusal = refusals.shift()
      if (refusal === 500) return new HttpResponse(null, { status: 500 })
      if (refusal) return HttpResponse.json({ errors: refusal }, { status: 422 })
      for (const { key, value } of changes) {
        if (value) database[key] = value
        else delete database[key]
      }
      return HttpResponse.json(settings())
    }),
  )
  return requests
}

const lockedMeanwhile = 'The operator has set this value. It cannot be changed here.'

const field = (name: string) => screen.findByRole<HTMLInputElement>('textbox', { name })
const checkbox = (name: string) => screen.findByRole<HTMLButtonElement>('checkbox', { name })
const lock = (name: string) => screen.findByRole<HTMLButtonElement>('button', { name: `${name}. The operator set this value.` })
const save = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })

const footerAddresses = () =>
  within(screen.getByRole('contentinfo'))
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))

async function enter(name: string, value: string) {
  const input = await field(name)
  await userEvent.clear(input)
  if (value) await userEvent.type(input, value)
}

const headings = (level: number) => screen.queryAllByRole('heading', { level }).map((heading) => heading.textContent)

async function valueOf(label: string) {
  const row = (await screen.findByText(label)).closest('[data-slot=setting-row]')
  return row?.querySelector('dd')?.textContent
}

async function saved() {
  expect(await screen.findByText('Saved.')).toBeTruthy()
}

async function pressInQuestion(name: string) {
  await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
}

describe('page "Settings"', () => {
  it('shows groups, panels and the values that apply in words', async () => {
    instance({ stored: { 'retention.comment-days': '1', 'retention.response-days': 'never' } })
    const { container } = renderApp('/settings')
    expect(await screen.findByRole('heading', { level: 3, name: 'Mail server' })).toBeTruthy()
    expect(headings(2)).toEqual(['Lists of the ensemble', 'Details and rules', 'Server'])
    expect(headings(3)).toEqual(['Ensemble', 'Contact', 'Legal', 'Language and time', 'Retention periods', 'Web address', 'Mails', 'Mail server'])
    expect(await valueOf('Name of the ensemble')).toBe('Not set')
    expect(await valueOf('Default language')).toBe('English, Default')
    expect(screen.getByText('English').lang).toBe('en')
    expect(await valueOf('Delete comments')).toBe('after 1 day')
    expect(await valueOf('Delete responses')).toBe('never')
    expect(await valueOf('Hours until a mail fails')).toBe('48')
    expect(await valueOf('Encryption')).toBe('STARTTLS')
    expect(await violations(container)).toEqual([])
    expect(formatMessage([german], 'settings-period', { days: 1 })).toBe('nach 1 Tag')
    expect(formatMessage([german], 'settings-period', { days: 30 })).toBe('nach 30 Tagen')
  })

  it('explains a locked setting at its lock and offers no form for a table that is locked as a whole', async () => {
    instance({ locked: { 'contact.mail': 'orga@example.org', 'legal.privacy-url': 'https://example.org/privacy' } })
    renderApp('/settings')
    expect((await screen.findByRole('link', { name: 'Edit Legal' })).getAttribute('href')).toBe('/settings/legal')
    expect(screen.queryByRole('link', { name: 'Edit Contact' })).toBeNull()
    expect(screen.getAllByRole('button', { name: /The operator set/ }).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Contact mail address. The operator set this value.',
      'Address of the privacy notice. The operator set this value.',
      'Time zone. The operator set this value.',
      'Server. The operator sets these values.',
    ])
  })

  it.each([
    [true, 'A password is set.'],
    [false, 'Not set'],
  ])('tells a screen reader about the password in words, with a password set: %s', async (mailPasswordSet, sentence) => {
    instance({ mailPasswordSet })
    renderApp('/settings')
    const row = (await screen.findByText('Password')).closest<HTMLElement>('[data-slot=setting-row]')!
    expect(within(row).getByText(sentence)).toBeTruthy()
    expect(row.querySelector('[aria-hidden]')?.textContent).toBe(mailPasswordSet ? '•'.repeat(8) : undefined)
  })

  it.each([
    [0, 'No sections yet'],
    [1, 'One section'],
    [4, '4 sections'],
  ])('counts %i sections in the row that leads to their list', async (count, text) => {
    instance()
    server.use(getListSectionsMockHandler(Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `Section ${index + 1}` }))))
    renderApp('/settings')
    expect(await screen.findByText(text)).toBeTruthy()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Sections' }).getAttribute('href')).toBe('/settings/sections')
  })

  it.each([
    ['both', ['settings', 'sections'], [], 'Settings'],
    ['the sections', ['sections'], ['Lists of the ensemble', 'Details and rules', 'Server'], 'Lists of the ensemble'],
    ['the settings', ['settings'], ['Lists of the ensemble', 'Details and rules'], 'Details and rules'],
  ])('shows what loaded when %s failed and moves the focus to the heading after a retry', async (_failed, paths, groups, focused) => {
    instance()
    server.use(...paths.map((name) => http.get(`*/api/${name}`, () => new HttpResponse(null, { status: 500 }), { once: true })))
    renderApp('/settings')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(headings(2)).toEqual(groups)
    await userEvent.click(retry)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull())
    expect(await screen.findByRole('heading', { name: 'Server' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: focused })))
  })
})

const failed = () => new HttpResponse(null, { status: 500 })

describe('retry of settings and sections that both failed', () => {
  it.each([
    ['sections', 'settings', 'both answers together'],
    ['sections', 'settings', 'the failure first'],
    ['sections', 'settings', 'the failure last'],
    ['settings', 'sections', 'both answers together'],
    ['settings', 'sections', 'the failure first'],
    ['settings', 'sections', 'the failure last'],
  ])('keeps the focus on "Try again" when only the %s load and the %s fail again, with %s', async (loading, failing, order) => {
    instance()
    server.use(http.get('*/api/settings', failed, { once: true }), http.get('*/api/sections', failed, { once: true }))
    const { queryClient } = renderApp('/settings')
    const pressed = await screen.findByRole('button', { name: 'Try again' })
    const answer: Record<string, () => void> = {}
    const held = (name: string) => new Promise<void>((resolve) => (answer[name] = resolve))
    server.use(
      http.get(`*/api/${loading}`, () => held(loading)),
      http.get(`*/api/${failing}`, () => held(failing).then(failed)),
    )
    await userEvent.click(pressed)
    await waitFor(() => expect(Object.keys(answer)).toHaveLength(2))
    const [first, second] = order === 'the failure first' ? [failing, loading] : [loading, failing]
    answer[first]!()
    await waitFor(() => expect(queryClient.isFetching()).toBe(order === 'both answers together' ? 2 : 1))
    answer[second]!()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    await waitFor(() => expect(pressed.isConnected).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' })))
  })
})

async function retrySettings(failure = failed) {
  instance()
  server.use(http.get('*/api/settings', failure))
  const { queryClient } = renderApp('/settings')
  const pressed = await screen.findByRole('button', { name: 'Try again' })
  expect(headings(2)).toEqual(['Lists of the ensemble', 'Details and rules'])
  let answer: (() => void) | undefined
  const held = new Promise<void>((resolve) => (answer = resolve))
  let requested = false
  server.use(
    http.get('*/api/settings', () => {
      requested = true
      return held.then(failure)
    }),
    http.get('*/api/sections', failed),
  )
  await userEvent.click(pressed)
  await waitFor(() => expect(requested).toBe(true))
  return {
    failSections: async () => {
      await act(() => queryClient.refetchQueries({ queryKey: getListSectionsQueryKey() }))
      await act(resultRendered)
    },
    failSettings: async () => {
      answer!()
      await waitFor(() => expect(queryClient.isFetching()).toBe(0))
      await act(resultRendered)
    },
  }
}

async function sectionsWithLastState() {
  await warningBelow(screen.getByRole('heading', { level: 2, name: 'Lists of the ensemble' }))
  expect(within(screen.getByRole('main')).getByRole('link', { name: 'Sections' })).toBeTruthy()
  const rules = screen.getByRole('heading', { level: 2, name: 'Details and rules' }).closest('section')!
  return within(rules).getByRole('button', { name: 'Try again' })
}

describe('retry of the settings while the sections fail', () => {
  it.each([
    ['status 500', 'during', failed],
    ['status 500', 'after', failed],
    ['no answer', 'during', () => HttpResponse.error()],
    ['no answer', 'after', () => HttpResponse.error()],
  ])('keeps the row of the sections and the focus on "Try again" of the settings with %s when the sections fail %s the retry', async (_failure, moment, failure) => {
    const { failSections, failSettings } = await retrySettings(failure)
    if (moment === 'after') await failSettings()
    await failSections()
    if (moment === 'during') await failSettings()
    const retry = await sectionsWithLastState()
    await waitFor(() => expect(document.activeElement).toBe(retry))
  })

  it.each(['during', 'after'])('leaves the focus on a link of the navigation when the organizer moved to it and the sections fail %s the retry', async (moment) => {
    wideContainers()
    server.use(getListGatheringsMockHandler({ upcoming: [], past: [], projects: [] }))
    const { failSections, failSettings } = await retrySettings()
    if (moment === 'after') await failSettings()
    const link = screen.getByRole('link', { name: 'Gatherings' })
    act(() => link.focus())
    await failSections()
    if (moment === 'during') await failSettings()
    await sectionsWithLastState()
    expect(document.activeElement).toBe(link)
  })
})

describe('form of a table', () => {
  it('leaves a field empty while its default applies and names the default, also next to a value', async () => {
    instance({ stored: { 'retention.response-days': '90' } })
    const { container } = renderApp('/settings/retention')
    const start = 'The period starts after the last day of a gathering.'
    expect((await field('Days until comments are deleted')).value).toBe('')
    expect(screen.getByRole('textbox', { name: 'Days until comments are deleted', description: `${start} Without a value: 30 days.` })).toBeTruthy()
    expect(screen.queryByText(/\(optional\)/)).toBeNull()
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Days until responses are deleted', description: `${start} Without a value: 365 days.` }).value).toBe('90')
    expect(await violations(container)).toEqual([])
    expect(formatMessage([german], 'settings-default-days', { days: 30 })).toBe('Ohne Angabe: 30 Tage.')
  })

  it('says whom the default language concerns and shows the time zone as text', async () => {
    instance()
    const { container } = renderApp('/settings/localization')
    const description = 'Without a value: English. It applies to organizers that the operator newly creates. All other members keep their language.'
    expect((await screen.findByRole('combobox', { name: 'Default language', description })).textContent).toBe('Default')
    expect(await lock('Time zone')).toBeTruthy()
    expect(screen.getByText('Europe/Berlin').tagName).toBe('DD')
    expect(await violations(container)).toEqual([])
  })

  it('keeps a locked address readable with its hint and offers no buttons', async () => {
    instance({ locked: { 'contact.mail': 'orga@example.org' } })
    const { container } = renderApp('/settings/contact')
    const mail = await field('Contact mail address')
    expect(mail.value).toBe('orga@example.org')
    expect(mail.readOnly).toBe(true)
    expect(mail.disabled).toBe(false)
    const description =
      'The operator set this value. Answers to mails go to this address. Use a mailbox that only organizers read. The address itself is public.'
    expect(screen.getByRole('textbox', { name: 'Contact mail address', description })).toBe(mail)
    act(() => screen.getByRole('button', { name: 'Contact mail address. The operator set this value.' }).focus())
    expect(await screen.findByRole('tooltip')).toBeTruthy()
    expect((await lock('Contact mail address')).getAttribute('aria-describedby')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Cancel' })).toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('disables select and checkbox of locked settings and the days next to "never"', async () => {
    instance({ locked: { 'localization.default-language': 'de', 'retention.comment-days': 'never' } })
    const { router } = renderApp('/settings/localization')
    const language = await screen.findByRole<HTMLButtonElement>('combobox', { name: 'Default language', description: /^The operator set this value\./ })
    expect(language.textContent).toBe('Deutsch')
    expect(language.disabled).toBe(true)
    await act(() => router.navigate({ to: '/settings/retention' }))
    const never = await screen.findByRole<HTMLButtonElement>('checkbox', { name: 'Never delete comments', description: /^The operator set this value\./ })
    expect(never.getAttribute('aria-checked')).toBe('true')
    expect(never.disabled).toBe(true)
    const days = await field('Days until comments are deleted')
    expect(days.disabled).toBe(true)
    expect(days.value).toBe('')
  })

  it('shows its heading without a field when the settings do not load, and the fields after a retry', async () => {
    instance()
    server.use(http.get('*/api/settings', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/settings/ensemble')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    const heading = screen.getByRole('heading', { level: 1, name: 'Edit Ensemble' })
    expect(screen.queryByRole('textbox')).toBeNull()
    await userEvent.click(retry)
    expect(await field('Name of the ensemble')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(heading))
  })

  it('shows no field with an old value when the settings fail to load again on opening, and the new value after a retry', async () => {
    instance({ stored: { 'ensemble.name': 'Old name' } })
    renderApp('/settings')
    const edit = await screen.findByRole('link', { name: 'Edit Ensemble' })
    server.use(http.get('*/api/settings', failed))
    await userEvent.click(edit)
    const heading = await screen.findByRole('heading', { level: 1, name: 'Edit Ensemble' })
    const retry = screen.getByRole('button', { name: 'Try again' })
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(lastStateWarnings()).toHaveLength(0)
    instance({ stored: { 'ensemble.name': 'New name' } })
    await userEvent.click(retry)
    expect((await field('Name of the ensemble')).value).toBe('New name')
    await waitFor(() => expect(document.activeElement).toBe(heading))
  })

  it('keeps the entered value when the settings fail to load again while the form is open', async () => {
    instance({ stored: { 'ensemble.name': 'Old name' } })
    const { queryClient } = renderApp('/settings/ensemble')
    await enter('Name of the ensemble', 'Entered name')
    server.use(http.get('*/api/settings', failed))
    await act(() => queryClient.invalidateQueries({ queryKey: getReadSettingsQueryKey() }))
    await warningAbovePage()
    expect((await field('Name of the ensemble')).value).toBe('Entered name')
  })

  it('discards the entered values on "Cancel"', async () => {
    instance({ stored: { 'ensemble.name': 'Vocal Ensemble Lindenhall' } })
    renderApp('/settings/ensemble')
    await enter('Name of the ensemble', 'Another name')
    const cancel = screen.getByRole('link', { name: 'Cancel' })
    expect(cancel.getAttribute('aria-current')).toBeNull()
    await userEvent.click(cancel)
    await userEvent.click(await screen.findByRole('link', { name: 'Edit Ensemble' }))
    expect((await field('Name of the ensemble')).value).toBe('Vocal Ensemble Lindenhall')
  })

  it('offers "All settings" after a save until the next change', async () => {
    instance()
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '90')
    await userEvent.click(save())
    await saved()
    expect(screen.getByRole('link', { name: 'All settings' }).getAttribute('href')).toBe('/settings')
    expect(screen.queryByRole('link', { name: 'Cancel' })).toBeNull()
    await userEvent.click(await checkbox('Never delete comments'))
    expect(await screen.findByRole('link', { name: 'Cancel' })).toBeTruthy()
    expect(screen.queryByText('Saved.')).toBeNull()
  })

  it('ends a save while the legal links still load', async () => {
    instance()
    renderApp('/settings/legal')
    await enter('Address of the imprint', 'https://example.org/imprint')
    const links = heldRequest('*/api/legal-links')
    server.use(links.handler)
    await userEvent.click(save())
    await links.asked()
    await saved()
    await waitFor(() => expect(isLocked(save())).toBe(false))
    links.answer(HttpResponse.json({}))
  })

  it('sends only the changed settings and shows the new name in the header and the tab', async () => {
    const requests = instance({ stored: { 'contact.mail': 'orga@example.org' } })
    renderApp('/settings/ensemble')
    await enter('Name of the ensemble', ' Vocal Ensemble Lindenhall ')
    await userEvent.click(save())
    await saved()
    expect(requests).toEqual([[{ key: 'ensemble.name', value: 'Vocal Ensemble Lindenhall' }]])
    expect((await field('Name of the ensemble')).value).toBe('Vocal Ensemble Lindenhall')
    expect(await within(screen.getByRole('banner')).findByText('Vocal Ensemble Lindenhall')).toBeTruthy()
    await waitFor(() => expect(document.title).toBe('Edit Ensemble · Vocal Ensemble Lindenhall'))
  })

  it('keeps the saved value when a request that a link sent before the save answers after it', async () => {
    instance({ stored: { 'ensemble.name': 'Choir' } })
    const { queryClient } = renderApp('/settings/ensemble')
    await enter('Name of the ensemble', 'Lindenhall')
    const beforeSave = JSON.stringify(availableData({ data: queryClient.getQueryData<readSettingsResponse>(getReadSettingsQueryKey()), error: null }))
    const settings = heldRequest('*/api/settings')
    server.use(settings.handler)
    await userEvent.hover(screen.getByRole('link', { name: 'Cancel' }))
    await settings.asked()
    await userEvent.click(save())
    await saved()
    settings.answer(new HttpResponse(beforeSave))
    await act(resultRendered)
    expect(JSON.stringify(queryClient.getQueryData(getReadSettingsQueryKey()))).toContain('Lindenhall')
  })

  it('removes a setting whose field was emptied', async () => {
    const requests = instance({ stored: { 'ensemble.name': 'Vocal Ensemble Lindenhall' } })
    renderApp('/settings/ensemble')
    await enter('Name of the ensemble', '')
    await userEvent.click(save())
    await saved()
    expect(requests).toEqual([[{ key: 'ensemble.name', value: null }]])
    expect(await within(screen.getByRole('banner')).findByText('Adunata')).toBeTruthy()
  })

  it('names every invalid field, focuses the first one and sends nothing', async () => {
    const requests = instance()
    renderApp('/settings/legal')
    await enter('Address of the imprint', 'example.org/imprint')
    await enter('Address of the privacy notice', 'example.org/privacy')
    await userEvent.click(save())
    expect(await screen.findAllByText('Enter a full address that starts with https:// or http://.')).toHaveLength(2)
    const privacy = await field('Address of the privacy notice')
    await waitFor(() => expect(document.activeElement).toBe(privacy))
    expect(requests).toEqual([])
  })

  it('shows a refusal of the server at its field and keeps the other values', async () => {
    instance({ refusals: [[{ field: 'legal.imprint-url', code: 'invalid' }]] })
    renderApp('/settings/legal')
    await enter('Address of the privacy notice', 'https://example.org/privacy')
    await enter('Address of the imprint', 'https://example.org/imprint')
    await userEvent.click(save())
    const imprint = await field('Address of the imprint')
    await waitFor(() => expect(imprint.getAttribute('aria-invalid')).toBe('true'))
    await waitFor(() => expect(document.activeElement).toBe(imprint))
    expect((await field('Address of the privacy notice')).value).toBe('https://example.org/privacy')
  })

  it('locks a field that the operator has set in the meantime and saves the other values', async () => {
    const locked: Record<string, string> = {}
    const requests = instance({ locked, refusals: [[{ field: 'legal.privacy-url', code: 'locked' }]] })
    renderApp('/settings/legal')
    await enter('Address of the privacy notice', 'https://example.org/privacy')
    await enter('Address of the imprint', 'https://example.org/imprint')
    locked['legal.privacy-url'] = 'https://example.org/operator'
    await userEvent.click(save())
    expect(await screen.findByText(lockedMeanwhile)).toBeTruthy()
    const privacy = await field('Address of the privacy notice')
    expect(privacy.value).toBe('https://example.org/operator')
    expect(privacy.readOnly).toBe(true)
    const newLock = await screen.findByRole('button', { name: 'Address of the privacy notice. The operator set this value.', description: lockedMeanwhile })
    await waitFor(() => expect(document.activeElement).toBe(newLock))
    await userEvent.click(save())
    await saved()
    expect(requests[1]).toEqual([{ key: 'legal.imprint-url', value: 'https://example.org/imprint' }])
  })

  it('moves the focus to the lock when the operator has set the only setting of the form', async () => {
    const locked: Record<string, string> = {}
    instance({ locked, refusals: [[{ field: 'contact.mail', code: 'locked' }]] })
    renderApp('/settings/contact')
    await enter('Contact mail address', 'orga@example.org')
    locked['contact.mail'] = 'operator@example.org'
    await userEvent.click(save())
    const newLock = await lock('Contact mail address')
    await waitFor(() => expect(document.activeElement).toBe(newLock))
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('says "Saved." and moves the focus to the lock when a save finds the only setting locked', async () => {
    const locked: Record<string, string> = {}
    instance({ locked })
    renderApp('/settings/contact')
    await field('Contact mail address')
    locked['contact.mail'] = 'operator@example.org'
    await userEvent.click(save())
    await saved()
    const newLock = await lock('Contact mail address')
    await waitFor(() => expect(document.activeElement).toBe(newLock))
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    expect(screen.getByRole('link', { name: 'All settings' })).toBeTruthy()
  })

  it('puts the focus on a refused field that stays open because its lock could not be read', async () => {
    instance({ refusals: [[{ field: 'contact.mail', code: 'locked' }]] })
    renderApp('/settings/contact')
    await enter('Contact mail address', 'orga@example.org')
    server.use(http.get('*/api/settings', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(save())
    expect(await screen.findByText(lockedMeanwhile)).toBeTruthy()
    const mail = await field('Contact mail address')
    expect(mail.readOnly).toBe(false)
    await waitFor(() => expect(document.activeElement).toBe(mail))
  })

  it('marks "never" as invalid when the server refuses it', async () => {
    instance({ refusals: [[{ field: 'retention.comment-days', code: 'invalid' }]] })
    renderApp('/settings/retention')
    const never = await checkbox('Never delete comments')
    await userEvent.click(never)
    await userEvent.click(save())
    await waitFor(() => expect(never.getAttribute('aria-invalid')).toBe('true'))
    await waitFor(() => expect(document.activeElement).toBe(never))
  })

  it('drops the old privacy address from the footer when the imprint shared it', async () => {
    const shared = 'https://example.org/legal'
    instance({ stored: { 'legal.privacy-url': shared, 'legal.imprint-url': shared } })
    renderApp('/settings/legal')
    await enter('Address of the privacy notice', 'https://example.org/privacy')
    await userEvent.click(save())
    await saved()
    await waitFor(() => expect(footerAddresses()).toEqual(['https://example.org/privacy', shared]))
  })

  it('sends no locked setting and drops the message of days that never replaces', async () => {
    const requests = instance({ stored: { 'retention.response-days': '90' }, locked: { 'retention.comment-days': '30' } })
    renderApp('/settings/retention')
    await enter('Days until responses are deleted', '1.5')
    await userEvent.click(save())
    expect(await screen.findByText('Enter a whole number from 0 to 4294967295.')).toBeTruthy()
    await userEvent.click(await checkbox('Never delete responses'))
    expect(screen.queryByText('Enter a whole number from 0 to 4294967295.')).toBeNull()
    await userEvent.click(save())
    await saved()
    expect(requests).toEqual([[{ key: 'retention.response-days', value: 'never' }]])
  })

  it('keeps the values and returns the focus to "Save" after an unexpected failure', async () => {
    instance({ refusals: [500] })
    renderApp('/settings/ensemble')
    await enter('Name of the ensemble', 'Vocal Ensemble')
    await pressWithFocusOnBody(save())
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(save()))
    expect((await field('Name of the ensemble')).value).toBe('Vocal Ensemble')
  })

  it('locks the days while data is never deleted and stores never without a question', async () => {
    const requests = instance({ stored: { 'retention.comment-days': '30' } })
    renderApp('/settings/retention')
    await userEvent.click(await checkbox('Never delete comments'))
    expect((await field('Days until comments are deleted')).disabled).toBe(true)
    await userEvent.click(save())
    await saved()
    expect(requests).toEqual([[{ key: 'retention.comment-days', value: 'never' }]])
  })
})

describe('question before a shorter retention period', () => {
  it('stores fewer days only after the confirmation', async () => {
    const requests = instance({ stored: { 'retention.comment-days': '90' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '30')
    await userEvent.click(save())
    const question = await screen.findByRole('alertdialog', {
      name: 'Delete data earlier?',
      description: 'Comments on past gatherings are then deleted earlier. Deleted data does not come back.',
    })
    await waitFor(() => expect(document.activeElement).toBe(within(question).getByRole('button', { name: 'Back' })))
    expect(requests).toEqual([])
    await pressInQuestion('Save')
    await saved()
    expect(requests).toEqual([[{ key: 'retention.comment-days', value: '30', confirmsEarlierDeletion: true }]])
    await waitFor(() => expect(document.activeElement).toBe(save()))
  })

  it('keeps the entered values and focuses "Save" after "Back"', async () => {
    const requests = instance({ stored: { 'retention.comment-days': '90' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '30')
    await userEvent.click(save())
    await screen.findByRole('alertdialog')
    await closeQuestion()
    await waitFor(() => expect(document.activeElement).toBe(save()))
    expect((await field('Days until comments are deleted')).value).toBe('30')
    expect(requests).toEqual([])
  })

  it('asks when never gives way to the default', async () => {
    const requests = instance({ stored: { 'retention.response-days': 'never' } })
    renderApp('/settings/retention')
    await userEvent.click(await checkbox('Never delete responses'))
    await userEvent.click(save())
    expect(await screen.findByRole('alertdialog', { description: /shortlists, line-ups, links and mails of past projects/ })).toBeTruthy()
    await pressInQuestion('Save')
    await saved()
    expect(requests).toEqual([[{ key: 'retention.response-days', value: null, confirmsEarlierDeletion: true }]])
  })

  it('does not ask for more days', async () => {
    const requests = instance({ stored: { 'retention.comment-days': '30' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '90')
    await userEvent.click(save())
    await saved()
    expect(requests).toEqual([[{ key: 'retention.comment-days', value: '90' }]])
  })

  it('compares with the period that the last save stored', async () => {
    instance({ stored: { 'retention.comment-days': '30' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '90')
    await userEvent.click(save())
    await saved()
    await enter('Days until comments are deleted', '60')
    await userEvent.click(save())
    expect(await screen.findByRole('alertdialog')).toBeTruthy()
  })

  it('compares with the period that applies when the organizer comes back to the page', async () => {
    instance({ stored: { 'retention.comment-days': '30' } })
    const { router } = renderApp('/settings/retention')
    await field('Days until comments are deleted')
    await act(() => router.navigate({ to: '/settings/sections' }))
    instance({ stored: { 'retention.comment-days': '365' } })
    await act(() => router.navigate({ to: '/settings/retention' }))
    expect((await field('Days until comments are deleted')).value).toBe('365')
    await enter('Days until comments are deleted', '90')
    await userEvent.click(save())
    expect(await screen.findByRole('alertdialog')).toBeTruthy()
  })

  it('asks when another organizer made the period longer after the page had loaded', async () => {
    instance({ stored: { 'retention.comment-days': '30' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '90')
    const requests = instance({ stored: { 'retention.comment-days': '365' }, refusals: [[{ field: 'retention.comment-days', code: 'unconfirmed' }]] })
    await userEvent.click(save())
    const question = await screen.findByRole('alertdialog', { description: /^The period has changed in the meantime\. Comments on past gatherings are then deleted/ })
    await waitFor(() => expect(document.activeElement).toBe(within(question).getByRole('button', { name: 'Back' })))
    expect(requests).toEqual([[{ key: 'retention.comment-days', value: '90' }]])
    await closeQuestion()
    await enter('Days until comments are deleted', '30')
    await userEvent.click(save())
    await pressInQuestion('Save')
    await saved()
    expect(requests.slice(1)).toEqual([[{ key: 'retention.comment-days', value: '30', confirmsEarlierDeletion: true }]])
  })

  it('asks again when the confirmed question left out a period that changed in the meantime', async () => {
    instance({ stored: { 'retention.comment-days': '90', 'retention.response-days': '100' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '30')
    await enter('Days until responses are deleted', '200')
    await userEvent.click(save())
    const question = await screen.findByRole('alertdialog', { description: /Comments on past gatherings are then deleted/ })
    const requests = instance({
      stored: { 'retention.comment-days': '90', 'retention.response-days': 'never' },
      refusals: [[{ field: 'retention.response-days', code: 'unconfirmed' }]],
    })
    await userEvent.click(within(question).getByRole('button', { name: 'Save' }))
    expect(await within(question).findByText('The period has changed in the meantime.')).toBeTruthy()
    expect(within(question).getByText(/shortlists, line-ups, links and mails of past projects/)).toBeTruthy()
    await pressInQuestion('Save')
    await saved()
    expect(requests[1]).toEqual([
      { key: 'retention.comment-days', value: '30', confirmsEarlierDeletion: true },
      { key: 'retention.response-days', value: '200', confirmsEarlierDeletion: true },
    ])
  })

  it('shows the values of the operator without a question when both periods got locked in the meantime', async () => {
    instance({ stored: { 'retention.comment-days': '30' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '90')
    instance({ locked: { 'retention.comment-days': '365', 'retention.response-days': '400' }, refusals: [[{ field: 'retention.comment-days', code: 'unconfirmed' }]] })
    await userEvent.click(save())
    const first = await screen.findByRole('button', { name: 'Days until comments are deleted. The operator set this value.', description: lockedMeanwhile })
    await waitFor(() => expect(document.activeElement).toBe(first))
    expect((await field('Days until comments are deleted')).value).toBe('365')
    expect((await field('Days until responses are deleted')).value).toBe('400')
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    expect(screen.queryByText('Saved.')).toBeNull()
  })

  it.each(['unconfirmed', 'locked'] as const)('closes at the lock and keeps the open period when the confirmed save is refused as %s and one period got locked', async (code) => {
    instance({ stored: { 'retention.comment-days': '90', 'retention.response-days': '100' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '30')
    await enter('Days until responses are deleted', '200')
    await userEvent.click(save())
    await screen.findByRole('alertdialog')
    const requests = instance({
      stored: { 'retention.comment-days': '90' },
      locked: { 'retention.response-days': 'never' },
      refusals: [[{ field: 'retention.response-days', code }]],
    })
    await pressInQuestion('Save')
    const newLock = await screen.findByRole('button', { name: 'Days until responses are deleted. The operator set this value.', description: lockedMeanwhile })
    await waitFor(() => expect(document.activeElement).toBe(newLock))
    expect((await checkbox('Never delete responses')).getAttribute('aria-checked')).toBe('true')
    expect((await field('Days until comments are deleted')).value).toBe('30')
    await userEvent.click(save())
    await pressInQuestion('Save')
    await saved()
    expect(requests[1]).toEqual([{ key: 'retention.comment-days', value: '30', confirmsEarlierDeletion: true }])
  })

  it('leaves out a period that only another organizer changed in the meantime', async () => {
    instance({ stored: { 'retention.comment-days': '30', 'retention.response-days': '100' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '90')
    const requests = instance({
      stored: { 'retention.comment-days': '365', 'retention.response-days': 'never' },
      refusals: [[{ field: 'retention.comment-days', code: 'unconfirmed' }]],
    })
    await userEvent.click(save())
    await screen.findByRole('alertdialog')
    await closeQuestion()
    expect((await checkbox('Never delete responses')).getAttribute('aria-checked')).toBe('true')
    await userEvent.click(save())
    await pressInQuestion('Save')
    await saved()
    expect(requests[1]).toEqual([{ key: 'retention.comment-days', value: '90', confirmsEarlierDeletion: true }])
  })

  it('names an invalid value first and opens no question', async () => {
    instance({ stored: { 'retention.comment-days': '90' } })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '30')
    await enter('Days until responses are deleted', '1.5')
    await userEvent.click(save())
    expect(await screen.findByText('Enter a whole number from 0 to 4294967295.')).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('closes after a refusal and focuses the refused field', async () => {
    instance({ stored: { 'retention.comment-days': '90' }, refusals: [[{ field: 'retention.response-days', code: 'invalid' }]] })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '30')
    await enter('Days until responses are deleted', '400')
    await userEvent.click(save())
    await pressInQuestion('Save')
    const responses = await field('Days until responses are deleted')
    await waitFor(() => expect(document.activeElement).toBe(responses))
    expect(responses.getAttribute('aria-invalid')).toBe('true')
    expect((await field('Days until comments are deleted')).value).toBe('30')
  })

  it('stays open after an unexpected failure and sends again on a new press', async () => {
    const requests = instance({ stored: { 'retention.comment-days': '90' }, refusals: [500] })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '30')
    await userEvent.click(save())
    const question = await screen.findByRole('alertdialog')
    await userEvent.click(within(question).getByRole('button', { name: 'Save' }))
    expect(await within(question).findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await pressInQuestion('Save')
    await saved()
    expect(requests).toHaveLength(2)
  })
})

describe('refused save of the settings', () => {
  it('asks to note the entries after a refusal without a reason', async () => {
    instance({ refusals: [[]] })
    renderApp('/settings/ensemble')
    await enter('Name of the ensemble', 'Kammerchor')
    await userEvent.click(save())
    expect((await screen.findByText(notAcceptedInForm)).closest('[role="alert"]')).toBeTruthy()
    expect((await field('Name of the ensemble')).value).toBe('Kammerchor')
    await waitFor(() => expect(document.activeElement).toBe(save()))
  })

  it('keeps the question open after a refusal without a reason', async () => {
    instance({ stored: { 'retention.comment-days': '90' }, refusals: [[]] })
    renderApp('/settings/retention')
    await enter('Days until comments are deleted', '30')
    await userEvent.click(save())
    const question = await screen.findByRole('alertdialog')
    await userEvent.click(within(question).getByRole('button', { name: 'Save' }))
    expect(await within(question).findByText(notAcceptedInForm)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(within(question).getByRole('button', { name: 'Back' })))
  })

  it('names a refused value in the language chosen afterwards', async () => {
    instance({ refusals: [[{ field: 'ensemble.name', code: 'tooLong' }]] })
    const { switchTo } = renderApp('/settings/ensemble')
    await enter('Name of the ensemble', 'Kammerchor')
    await userEvent.click(save())
    await screen.findByText('This is too long.')
    switchTo('de')
    expect(screen.getByText('Das ist zu lang.')).toBeTruthy()
  })
})

describe('"Cancel" while the settings are saved', () => {
  it('stays the same locked element and leaves the page only after a failure', async () => {
    instance()
    const request = heldRequest('*/api/settings', 'patch')
    server.use(request.handler)
    const { router } = renderApp('/settings/contact')
    await enter('Contact mail address', 'choir@example.org')
    const cancel = screen.getByRole('link', { name: 'Cancel' })
    await userEvent.click(save())
    await waitFor(() => expect(isLocked(save())).toBe(true))
    expect(screen.getByRole('link', { name: 'Cancel' })).toBe(cancel)
    expect([cancel.getAttribute('aria-disabled'), cancel.hasAttribute('href')]).toEqual(['true', false])
    await userEvent.click(cancel, { pointerEventsCheck: 0 })
    expect(router.state.location.pathname).toBe('/settings/contact')
    await request.asked()
    request.answer(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(isLocked(save())).toBe(false))
    await userEvent.click(cancel)
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'))
  })
})
