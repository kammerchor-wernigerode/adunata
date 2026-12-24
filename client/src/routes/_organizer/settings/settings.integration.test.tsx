// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getCurrentSessionMockHandler, getListMembersMockHandler, getListSectionsMockHandler } from '@/api/generated/api.msw'
import type { FieldError, InstanceSettings, Member, Setting, SettingChanges } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import { closeQuestion, pressWithFocusOnBody, renderApp, violations } from '@/testing/app'
import { setupApiServer } from '@/testing/server'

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
  'mail.max-attempts': '10',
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

const field = (name: string) => screen.findByRole<HTMLInputElement>('textbox', { name })
const checkbox = (name: string) => screen.findByRole<HTMLButtonElement>('checkbox', { name })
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

async function saved() {
  expect(await screen.findByText('Saved.')).toBeTruthy()
}

async function pressInQuestion(name: string) {
  await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
}

describe('page "Settings"', () => {
  it('leaves a field empty while its default applies and names the default, also next to a value', async () => {
    instance({ stored: { 'retention.response-days': '90' } })
    const { container } = renderApp('/settings')
    expect((await field('Days until comments are deleted')).value).toBe('')
    expect(screen.getByRole('textbox', { name: 'Days until comments are deleted', description: 'Without a value: 30 days.' })).toBeTruthy()
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Days until responses are deleted', description: 'Without a value: 365 days.' }).value).toBe('90')
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Default language', description: 'Without a value: English.' }).selectedIndex).toBe(0)
    expect(await violations(container)).toEqual([])
    expect(formatMessage([german], 'settings-default-days', { days: 30 })).toBe('Ohne Angabe: 30 Tage.')
  })

  it('disables every kind of locked field and names the operator', async () => {
    instance({ locked: { 'ensemble.name': 'Vocal Ensemble Lindenhall', 'localization.default-language': 'de', 'retention.comment-days': 'never' } })
    renderApp('/settings')
    const description = 'The operator set this value.'
    const name = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Name of the ensemble', description })
    expect(name.value).toBe('Vocal Ensemble Lindenhall')
    const never = screen.getByRole('checkbox', { name: 'Never delete comments', description })
    expect(never.getAttribute('aria-checked')).toBe('true')
    const language = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Default language', description })
    expect(language.value).toBe('de')
    for (const control of [name, never, language, await field('Days until comments are deleted')]) expect(control.matches(':disabled')).toBe(true)
    expect((await field('Contact mail address')).matches(':disabled')).toBe(false)
  })

  it.each([
    [true, 'A password is set.'],
    [false, 'No password is set.'],
  ])('shows the settings of the start in disabled fields, with a password set: %s', async (mailPasswordSet, sentence) => {
    instance({ mailPasswordSet })
    renderApp('/settings')
    const region = await screen.findByRole('region', { name: 'Set by the operator' })
    const inputs = within(region).getAllByRole<HTMLInputElement>('textbox')
    expect(inputs.map((input) => input.value)).toEqual(Object.values(ofTheStart))
    expect(inputs.every((input) => input.disabled)).toBe(true)
    expect(within(region).getByText(sentence)).toBeTruthy()
  })

  it('shows no form when the settings do not load, and the form after a retry', async () => {
    instance()
    server.use(http.get('*/api/settings', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/settings')
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    await userEvent.click(retry)
    expect(await field('Name of the ensemble')).toBeTruthy()
  })

  it('sends only the changed settings and shows the new name in the header and the tab', async () => {
    const requests = instance({ stored: { 'contact.mail': 'orga@example.org' } })
    renderApp('/settings')
    await enter('Name of the ensemble', ' Vocal Ensemble Lindenhall ')
    await userEvent.click(save())
    await saved()
    expect(requests).toEqual([[{ key: 'ensemble.name', value: 'Vocal Ensemble Lindenhall' }]])
    expect((await field('Name of the ensemble')).value).toBe('Vocal Ensemble Lindenhall')
    expect(await within(screen.getByRole('banner')).findByText('Vocal Ensemble Lindenhall')).toBeTruthy()
    await waitFor(() => expect(document.title).toBe('Settings · Vocal Ensemble Lindenhall'))
  })

  it('removes a setting whose field was emptied', async () => {
    const requests = instance({ stored: { 'ensemble.name': 'Vocal Ensemble Lindenhall' } })
    renderApp('/settings')
    await enter('Name of the ensemble', '')
    await userEvent.click(save())
    await saved()
    expect(requests).toEqual([[{ key: 'ensemble.name', value: null }]])
    expect(await within(screen.getByRole('banner')).findByText('Adunata')).toBeTruthy()
  })

  it('names every invalid field, focuses the first one and sends nothing', async () => {
    const requests = instance()
    renderApp('/settings')
    await enter('Days until comments are deleted', '1.5')
    await enter('Address of the imprint', 'example.org/imprint')
    await userEvent.click(save())
    expect(await screen.findByText('Enter a full address that starts with https:// or http://.')).toBeTruthy()
    expect(screen.getByText('Enter a whole number from 0 to 4294967295.')).toBeTruthy()
    const imprint = await field('Address of the imprint')
    await waitFor(() => expect(document.activeElement).toBe(imprint))
    expect(requests).toEqual([])
  })

  it('shows a refusal of the server at its field and keeps the other values', async () => {
    instance({ refusals: [[{ field: 'contact.mail', code: 'invalid' }], [{ field: 'contact.mail', code: 'locked' }]] })
    renderApp('/settings')
    await enter('Name of the ensemble', 'Vocal Ensemble')
    await enter('Contact mail address', 'orga@example')
    await userEvent.click(save())
    expect(await screen.findByText(/^Enter an address such as orga@example\.org/)).toBeTruthy()
    const mail = await field('Contact mail address')
    await waitFor(() => expect(document.activeElement).toBe(mail))
    expect((await field('Name of the ensemble')).value).toBe('Vocal Ensemble')
    await userEvent.click(save())
    expect(await screen.findByText('The operator has set this value. It cannot be changed here.')).toBeTruthy()
  })

  it('locks a field that the operator has set in the meantime and saves the other values', async () => {
    const locked: Record<string, string> = {}
    const requests = instance({ locked, refusals: [[{ field: 'contact.mail', code: 'locked' }]] })
    renderApp('/settings')
    await enter('Name of the ensemble', 'Vocal Ensemble')
    await enter('Contact mail address', 'orga@example.org')
    locked['contact.mail'] = 'operator@example.org'
    await userEvent.click(save())
    expect(await screen.findByText('The operator has set this value. It cannot be changed here.')).toBeTruthy()
    const mail = await field('Contact mail address')
    expect(mail.value).toBe('operator@example.org')
    expect(mail.disabled).toBe(true)
    await waitFor(() => expect(document.activeElement).toBe(save()))
    await userEvent.click(save())
    await saved()
    expect(requests[1]).toEqual([{ key: 'ensemble.name', value: 'Vocal Ensemble' }])
  })

  it('puts the focus on a refused field that stays open because its lock could not be read', async () => {
    instance({ refusals: [[{ field: 'contact.mail', code: 'locked' }]] })
    renderApp('/settings')
    await enter('Contact mail address', 'orga@example.org')
    server.use(http.get('*/api/settings', () => new HttpResponse(null, { status: 500 })))
    await userEvent.click(save())
    expect(await screen.findByText('The operator has set this value. It cannot be changed here.')).toBeTruthy()
    const mail = await field('Contact mail address')
    expect(mail.disabled).toBe(false)
    await waitFor(() => expect(document.activeElement).toBe(mail))
  })

  it('marks "never" as invalid when the server refuses it', async () => {
    instance({ refusals: [[{ field: 'retention.comment-days', code: 'invalid' }]] })
    renderApp('/settings')
    const never = await checkbox('Never delete comments')
    await userEvent.click(never)
    await userEvent.click(save())
    await waitFor(() => expect(never.getAttribute('aria-invalid')).toBe('true'))
    await waitFor(() => expect(document.activeElement).toBe(never))
  })

  it('drops the old privacy address from the footer when the imprint shared it', async () => {
    const shared = 'https://example.org/legal'
    instance({ stored: { 'legal.privacy-url': shared, 'legal.imprint-url': shared } })
    renderApp('/settings')
    await enter('Address of the privacy notice', 'https://example.org/privacy')
    await userEvent.click(save())
    await saved()
    await waitFor(() => expect(footerAddresses()).toEqual(['https://example.org/privacy', shared]))
  })

  it('sends no locked setting and drops the message of days that never replaces', async () => {
    const requests = instance({ stored: { 'retention.response-days': '90' }, locked: { 'ensemble.name': 'Vocal Ensemble', 'retention.comment-days': '30' } })
    renderApp('/settings')
    await enter('Days until responses are deleted', '1.5')
    await userEvent.click(save())
    expect(await screen.findByText('Enter a whole number from 0 to 4294967295.')).toBeTruthy()
    await userEvent.click(await checkbox('Never delete responses'))
    await userEvent.click(save())
    await saved()
    expect(requests).toEqual([[{ key: 'retention.response-days', value: 'never' }]])
    expect(screen.queryByText('Enter a whole number from 0 to 4294967295.')).toBeNull()
  })

  it('keeps the values and returns the focus to "Save" after an unexpected failure', async () => {
    instance({ refusals: [500] })
    renderApp('/settings')
    await enter('Name of the ensemble', 'Vocal Ensemble')
    await pressWithFocusOnBody(save())
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(save()))
    expect((await field('Name of the ensemble')).value).toBe('Vocal Ensemble')
  })

  it('locks the days while data is never deleted and stores never without a question', async () => {
    const requests = instance({ stored: { 'retention.comment-days': '30' } })
    renderApp('/settings')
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
    renderApp('/settings')
    await enter('Days until comments are deleted', '30')
    await userEvent.click(save())
    const question = await screen.findByRole('alertdialog', {
      name: 'Delete data earlier?',
      description: 'Adunata then deletes comments on past gatherings earlier. Deleted data does not come back.',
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
    renderApp('/settings')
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
    renderApp('/settings')
    await userEvent.click(await checkbox('Never delete responses'))
    await userEvent.click(save())
    expect(await screen.findByRole('alertdialog', { description: /line-ups, links and mails of past projects/ })).toBeTruthy()
    await pressInQuestion('Save')
    await saved()
    expect(requests).toEqual([[{ key: 'retention.response-days', value: null, confirmsEarlierDeletion: true }]])
  })

  it('does not ask for more days', async () => {
    const requests = instance({ stored: { 'retention.comment-days': '30' } })
    renderApp('/settings')
    await enter('Days until comments are deleted', '90')
    await userEvent.click(save())
    await saved()
    expect(requests).toEqual([[{ key: 'retention.comment-days', value: '90' }]])
  })

  it('compares with the period that the last save stored', async () => {
    instance({ stored: { 'retention.comment-days': '30' } })
    renderApp('/settings')
    await enter('Days until comments are deleted', '90')
    await userEvent.click(save())
    await saved()
    await enter('Days until comments are deleted', '60')
    await userEvent.click(save())
    expect(await screen.findByRole('alertdialog')).toBeTruthy()
  })

  it('compares with the period that applies when the organizer comes back to the page', async () => {
    instance({ stored: { 'retention.comment-days': '30' } })
    server.use(getListMembersMockHandler([]), getListSectionsMockHandler([]))
    const { router } = renderApp('/settings')
    await field('Days until comments are deleted')
    await act(() => router.navigate({ to: '/settings/sections' }))
    instance({ stored: { 'retention.comment-days': '365' } })
    await act(() => router.navigate({ to: '/settings' }))
    expect((await field('Days until comments are deleted')).value).toBe('365')
    await enter('Days until comments are deleted', '90')
    await userEvent.click(save())
    expect(await screen.findByRole('alertdialog')).toBeTruthy()
  })

  it('asks when another organizer made the period longer after the page had loaded', async () => {
    instance({ stored: { 'retention.comment-days': '30' } })
    renderApp('/settings')
    await enter('Days until comments are deleted', '90')
    const requests = instance({ stored: { 'retention.comment-days': '365' }, refusals: [[{ field: 'retention.comment-days', code: 'unconfirmed' }]] })
    await userEvent.click(save())
    const question = await screen.findByRole('alertdialog', { description: /^The period has changed in the meantime\. Adunata then deletes comments/ })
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
    renderApp('/settings')
    await enter('Days until comments are deleted', '30')
    await enter('Days until responses are deleted', '200')
    await userEvent.click(save())
    const question = await screen.findByRole('alertdialog', { description: /deletes comments on past gatherings/ })
    const requests = instance({
      stored: { 'retention.comment-days': '90', 'retention.response-days': 'never' },
      refusals: [[{ field: 'retention.response-days', code: 'unconfirmed' }]],
    })
    await userEvent.click(within(question).getByRole('button', { name: 'Save' }))
    expect(await within(question).findByText('The period has changed in the meantime.')).toBeTruthy()
    expect(within(question).getByText(/line-ups, links and mails of past projects/)).toBeTruthy()
    await pressInQuestion('Save')
    await saved()
    expect(requests[1]).toEqual([
      { key: 'retention.comment-days', value: '30', confirmsEarlierDeletion: true },
      { key: 'retention.response-days', value: '200', confirmsEarlierDeletion: true },
    ])
  })

  it('leaves out a period that only another organizer changed in the meantime', async () => {
    instance({ stored: { 'retention.comment-days': '30', 'retention.response-days': '100' } })
    renderApp('/settings')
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
    renderApp('/settings')
    await enter('Days until comments are deleted', '30')
    await enter('Address of the imprint', 'example.org')
    await userEvent.click(save())
    expect(await screen.findByText('Enter a full address that starts with https:// or http://.')).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('closes after a refusal and focuses the refused field', async () => {
    instance({ stored: { 'retention.comment-days': '90' }, refusals: [[{ field: 'contact.mail', code: 'invalid' }]] })
    renderApp('/settings')
    await enter('Days until comments are deleted', '30')
    await enter('Contact mail address', 'orga@example')
    await userEvent.click(save())
    await pressInQuestion('Save')
    const mail = await field('Contact mail address')
    await waitFor(() => expect(document.activeElement).toBe(mail))
    expect(mail.getAttribute('aria-invalid')).toBe('true')
    expect((await field('Days until comments are deleted')).value).toBe('30')
  })

  it('stays open after an unexpected failure and sends again on a new press', async () => {
    const requests = instance({ stored: { 'retention.comment-days': '90' }, refusals: [500] })
    renderApp('/settings')
    await enter('Days until comments are deleted', '30')
    await userEvent.click(save())
    const question = await screen.findByRole('alertdialog')
    await userEvent.click(within(question).getByRole('button', { name: 'Save' }))
    expect(await within(question).findByText('Something went wrong. Try again.')).toBeTruthy()
    await pressInQuestion('Save')
    await saved()
    expect(requests).toHaveLength(2)
  })
})
