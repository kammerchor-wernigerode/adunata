// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createMemoryHistory } from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { getListGatheringsQueryKey, getListLineUpQueryKey } from '@/api/generated/api'
import {
  getCurrentSessionMockHandler,
  getGetGatheringCountsMockHandler,
  getGetGatheringMockHandler,
  getGetLineUpEntryMockHandler,
  getLegalLinksMockHandler,
  getListInvitationsMockHandler,
  getListLineUpAtMockHandler,
  getListAskedMockHandler,
  getListLineUpMockHandler,
  getListMembersMockHandler,
  getListProjectGatheringsMockHandler,
  getListProjectsMockHandler,
  getListSectionsMockHandler,
  getListShortlistMockHandler,
  getOverviewMockHandler,
} from '@/api/generated/api.msw'
import type { AskedMember, Gathering, GatheringLineUpMember, LineUpMember, ListedProject, Member, ProjectGathering, ProjectGatherings, Section, ShortlistedMember } from '@/api/generated/model'
import { createBundle, formatMessage } from '@/l10n/bundle'
import { hasFailed } from '@/lib/source'
import type { Translate } from '@/l10n/translate'
import { resultRendered } from '@/lib/resultRendered'
import { failedText, failure as serverFailure, gone, refusal } from '@/testing/answers'
import { closeQuestion, confirmQuestion, expectFailureInQuestion, focusedHeading, followDestination, openQuestion, pressSkipLink, pressWithFocusOnBody, renderApp, silenceProvokedErrors, violations } from '@/testing/app'
import { chooseToday } from '@/testing/fields'
import { heldRequest } from '@/testing/heldRequest'
import { pendingInvitations } from '@/testing/pendingInvitations'
import { notFoundAheadOfGathering, setupApiServer } from '@/testing/server'
import { isLocked, labelOf } from '@/testing/signs'
import { measuredWidth, wideContainers } from '@/testing/wideContainers'
import * as focusModule from './-components/focusButtonOrPage'

const server = setupApiServer(...notFoundAheadOfGathering)

const german = createBundle('de', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/de.ftl'), 'utf8'))
const deutsch: Translate = (id, args) => formatMessage([german], id, args)
const englishBundle = createBundle('en', readFileSync(path.join(import.meta.dirname, '../../../../../server/locales/en.ftl'), 'utf8'))
const englishText: Translate = (id, args) => formatMessage([englishBundle], id, args)

const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true }

/** What a project without a gathering carries besides id, name and description. */
const unspanned = { firstDay: null, lastDay: null, gatheringCount: 0, past: false, activeLineUpCount: 0 }

const oratorio: ListedProject = { id: 7, name: 'Weihnachtsoratorium', description: null, ...unspanned }

/** Serves the projects like the server does and records every request that changes them. */
function signedIn(initial: ListedProject[] = [oratorio]) {
  let projects = [...initial]
  const requests: string[] = []
  function taken(name: string, id?: number) {
    const conflict = projects.find((project) => project.id !== id && project.name.toLowerCase() === name.trim().toLowerCase())
    return conflict && HttpResponse.json({ errors: [{ field: 'name', code: 'taken', conflict: conflict.name }] }, { status: 422 })
  }
  server.use(
    getLegalLinksMockHandler({}),
    getCurrentSessionMockHandler(ada),
    http.get('*/api/gatherings', () => HttpResponse.json({ upcoming: [], past: [], projects })),
    getListProjectGatheringsMockHandler({ upcoming: [], pastAndCancelled: [] }),
    getListAskedMockHandler([]),
    getListShortlistMockHandler([]),
    getListLineUpMockHandler([]),
    getListSectionsMockHandler([]),
    http.get('*/api/projects/:id', ({ params }) => {
      const project = projects.find((candidate) => String(candidate.id) === params.id)
      return project ? HttpResponse.json(project) : new HttpResponse(null, { status: 404 })
    }),
    http.post('*/api/projects', async ({ request }) => {
      const { name, description } = (await request.json()) as { name: string; description: string }
      const refused = taken(name)
      if (refused) return refused
      const created = { ...unspanned, id: 99, name: name.trim(), description: description.trim() || null }
      projects = [...projects, created]
      requests.push('create')
      return HttpResponse.json(created, { status: 201 })
    }),
    http.put('*/api/projects/:id', async ({ params, request }) => {
      const { name, description } = (await request.json()) as { name: string; description: string }
      const refused = taken(name, Number(params.id))
      if (refused) return refused
      const changed = { ...unspanned, id: Number(params.id), name: name.trim(), description: description.trim() || null }
      projects = projects.map((project) => (project.id === changed.id ? changed : project))
      requests.push('change')
      return HttpResponse.json(changed)
    }),
    http.delete('*/api/projects/:id', ({ params }) => {
      requests.push('delete')
      projects = projects.filter((project) => String(project.id) !== params.id)
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return requests
}

const rehearsal: Gathering = {
  id: 31,
  title: 'Probe',
  places: ['Wernigerode'],
  placesProbable: false,
  daysProbable: false,
  description: null,
  start: { date: '2026-12-05' },
  end: { date: '2026-12-05' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [7],
  projects: [{ id: 7, name: 'Weihnachtsoratorium' }],
}

/** A gathering of the project on the given day of December 2026, with the names of its other projects. */
function entry(day: number, changes: Partial<Gathering> = {}, otherProjects: string[] = []): ProjectGathering {
  const date = `2026-12-${String(day).padStart(2, '0')}`
  return {
    gathering: { ...rehearsal, id: 100 + day, title: `Probe ${day}`, start: { date: date }, end: { date: date }, ...changes },
    counts: { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 },
    otherProjects,
  }
}

function withGatherings(gatherings: ProjectGatherings) {
  server.use(getListProjectGatheringsMockHandler(gatherings))
}

/** The project Weihnachtsoratorium with the given number of gatherings in December 2026. */
function spanned(count: number): ListedProject {
  return { ...oratorio, firstDay: '2026-12-01', lastDay: '2026-12-24', gatheringCount: count }
}

async function save() {
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
}

const soprano: Section = { id: 1, name: 'Soprano' }
const alto: Section = { id: 2, name: 'Alto' }

/** A line-up of `count` members, numbered by last name, in the sections the function gives for each number. */
function lineUp(count: number, sectionOf: (index: number) => number | null = () => null, inactive: number[] = []): LineUpMember[] {
  return Array.from({ length: count }, (_, index) => ({
    memberId: 200 + index,
    firstName: `First${index}`,
    lastName: `Last${String(index).padStart(2, '0')}`,
    sectionId: sectionOf(index),
    active: !inactive.includes(index),
    counts: { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 },
    lapsingAcceptances: 0,
    notifiable: false,
    remindable: false,
    linkActive: false,
  }))
}

/** The answers of a member of the line-up across the open gatherings of the project. */
function standing(accepted: number, tentative: number, declined: number, pending: number) {
  return { accepted, tentative, declined, pending, notified: 0 }
}

function withLineUp(members: LineUpMember[], sections: Section[] = []) {
  server.use(getListLineUpMockHandler(members), getListSectionsMockHandler(sections))
}

/** Makes every measured container the given width in px at a root font size of 16 px. Returns a function that resizes them. */
function containersOf(width: number) {
  document.documentElement.style.fontSize = '16px'
  let current = width
  measuredWidth(() => current)
  const observed = new Set<{ callback: ResizeObserverCallback; target: Element; observer: ResizeObserver }>()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly callback: ResizeObserverCallback
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
      }
      observe(target: Element) {
        observed.add({ callback: this.callback, target, observer: this })
        this.callback([{ target } as ResizeObserverEntry], this)
      }
      unobserve() {}
      disconnect() {
        for (const observation of observed) if (observation.observer === this) observed.delete(observation)
      }
    },
  )
  return (next: number) => {
    current = next
    act(() => {
      for (const { callback, target, observer } of observed) callback([{ target } as ResizeObserverEntry], observer)
    })
  }
}

const blockedStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
  clear: () => {
    throw new Error('blocked')
  },
}

/** The triggers of the folded groups of the section "Line-up" with their state. */
function groupTriggers(section: HTMLElement) {
  return within(section)
    .queryAllByRole('button')
    .filter((button) => button.hasAttribute('aria-expanded'))
    .map((button) => `${button.textContent} ${button.getAttribute('aria-expanded')}`)
}

describe('gathering list', () => {
  it('offers to create a project before a gathering', async () => {
    signedIn()
    const { router } = renderApp('/gatherings')
    const heading = await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    const links = within(heading.parentElement!.parentElement!).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Create project', 'Create gathering'])
    expect(links.map((link) => link.getAttribute('data-variant'))).toEqual(['outline', 'default'])
    expect(screen.getByRole('main').querySelector('[data-variant="success"]')).toBeNull()
    await userEvent.click(links[0]!)
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/new'))
    expect(deutsch('projects-create')).toBe('Projekt anlegen')
  })

  it('marks gatherings as the current entry on every page of a project', async () => {
    wideContainers()
    signedIn()
    const { router } = renderApp('/projects/new')
    const navigation = await screen.findByRole('navigation', { name: 'Main navigation' })
    for (const page of ['/projects/new', '/projects/7', '/projects/7/edit']) {
      await act(() => router.navigate({ to: page }))
      await waitFor(() => expect(within(navigation).getByRole('link', { name: 'Gatherings' }).getAttribute('aria-current')).toBe('page'))
      const current = within(navigation)
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page')
      expect(current).toHaveLength(1)
    }
  })
})

/** Opens the gathering list through the entry "Gatherings" of the menu and returns the section "Current projects". */
async function backToGatheringList() {
  await followDestination('Gatherings')
  return (await screen.findByRole('heading', { level: 2, name: 'Current projects' })).closest('section')!
}

describe('projects on the gathering list', () => {
  it('shows a saved new project without reloading', async () => {
    signedIn([])
    renderApp('/gatherings')
    await userEvent.click(await screen.findByRole('link', { name: 'Create project' }))
    await userEvent.type(await screen.findByLabelText('Name'), 'Weihnachtsoratorium')
    await save()
    await screen.findByText('Weihnachtsoratorium was saved.')
    const current = await backToGatheringList()
    expect(within(current).getByRole('heading', { level: 3 }).textContent).toBe('WeihnachtsoratoriumNo gatherings yet')
  })

  it('shows a renamed project without reloading', async () => {
    signedIn()
    const { router } = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 2, name: 'Current projects' })
    await act(() => router.navigate({ to: '/projects/$projectId/edit', params: { projectId: '7' } }))
    const name = await screen.findByLabelText('Name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Weihnachtsoratorium 2027')
    await save()
    await screen.findByText('Weihnachtsoratorium 2027 was saved.')
    const current = await backToGatheringList()
    expect(within(within(current).getByRole('heading', { level: 3 })).getByRole('link').textContent).toBe('Weihnachtsoratorium 2027')
  })
})

describe('form of a project', () => {
  it('shows heading, alert region, fields and actions of a new project', async () => {
    signedIn()
    const { container } = renderApp('/projects/new')
    expect(await screen.findByRole('heading', { level: 1, name: 'Create project' })).toBeTruthy()
    const form = container.querySelector('form')!
    expect(within(form).getByRole('alert')).toBeTruthy()
    expect(screen.getByLabelText('Name')).toBeTruthy()
    expect(screen.getByLabelText('Description (optional)').getAttribute('rows')).toBe('6')
    expect(screen.queryByRole('button', { name: 'Delete project' })).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-create-title')).toBe('Projekt anlegen')
  })

  it('saves a new project and opens its page with the alert in focus', async () => {
    signedIn([])
    const { router } = renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Weihnachtsoratorium')
    await save()
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/99'))
    const alert = await screen.findByText('Weihnachtsoratorium was saved.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(router.state.location.href).toBe('/projects/99')
    expect(deutsch('project-saved', { name: 'Weihnachtsoratorium' })).toBe('Weihnachtsoratorium ist gespeichert.')
  })

  it('refuses an empty name at the field', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [{ field: 'name', code: 'required' }] }, { status: 422 })))
    renderApp('/projects/new')
    await screen.findByLabelText('Name')
    await save()
    const field = screen.getByLabelText('Name')
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(field.getAttribute('aria-describedby')!)?.textContent).toBe('Fill in this field.')
  })

  it('refuses a name that is too long', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [{ field: 'name', code: 'tooLong' }] }, { status: 422 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'x')
    await save()
    expect(await screen.findByText('This is too long.')).toBeTruthy()
  })

  it('refuses a taken name with the stored name', async () => {
    signedIn()
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'weihnachtsoratorium')
    await save()
    const field = screen.getByLabelText('Name')
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(screen.getByText('A project named Weihnachtsoratorium already exists. Choose another name.')).toBeTruthy()
    expect(deutsch('error-project-taken', { conflict: 'Weihnachtsoratorium' })).toBe('Ein Projekt mit dem Namen Weihnachtsoratorium gibt es schon. Wähle einen anderen Namen.')
  })

  it('says that a refused name is not valid', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [{ field: 'name', code: 'invalid' }] }, { status: 422 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await save()
    const field = screen.getByLabelText('Name')
    await waitFor(() => expect(field.getAttribute('aria-invalid')).toBe('true'))
    expect(screen.getByText('This value is not valid.')).toBeTruthy()
    expect(deutsch('error-invalid')).toBe('Dieser Wert ist ungültig.')
  })

  it('counts a description that is too long', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [{ field: 'description', code: 'tooLong' }] }, { status: 422 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    const description = screen.getByLabelText('Description (optional)')
    await userEvent.click(description)
    await userEvent.paste('x'.repeat(2010))
    await save()
    await waitFor(() => expect(document.activeElement).toBe(description))
    expect(description.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('The description has 2010 characters. At most 2,000 are allowed.')).toBeTruthy()
    expect(deutsch('error-project-description-too-long', { count: '2010' })).toBe('Die Beschreibung hat 2010 Zeichen. Erlaubt sind höchstens 2000.')
  })

  it('counts the characters again when the organizer deletes one', async () => {
    signedIn()
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await userEvent.click(screen.getByLabelText('Description (optional)'))
    await userEvent.paste('x'.repeat(2010))
    await save()
    await screen.findByText('The description has 2010 characters. At most 2,000 are allowed.')
    await userEvent.type(screen.getByLabelText('Description (optional)'), '{Backspace}')
    expect(await screen.findByText('The description has 2009 characters. At most 2,000 are allowed.')).toBeTruthy()
  })

  it('names the taken name in the language chosen afterwards', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => refusal('name', 'taken', 'Passion')))
    const { switchTo } = renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'passion')
    await save()
    await screen.findByText('A project named Passion already exists. Choose another name.')
    switchTo('de')
    expect(screen.getByText(deutsch('error-project-taken', { conflict: 'Passion' }))).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('passion')
  })

  it('shows the new name on the overview of a gathering right after a rename', async () => {
    const requests = signedIn()
    server.use(
      http.get('*/api/gatherings/:id', () => HttpResponse.json({ ...rehearsal, projects: [{ id: 7, name: requests.includes('change') ? 'Passion 2029' : 'Weihnachtsoratorium' }] })),
      getListMembersMockHandler([]),
      getListInvitationsMockHandler([]),
      getListLineUpAtMockHandler([]),
      getOverviewMockHandler({ rows: [], totals: { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }, sections: [], cancellationMails: 0, leftToInvite: 0 }),
    )
    const { router } = renderApp('/gatherings/31')
    expect(await screen.findByText((_, element) => element?.tagName === 'P' && element.textContent === 'Part of Weihnachtsoratorium')).toBeTruthy()
    await act(() => router.navigate({ to: '/projects/$projectId/edit', params: { projectId: '7' } }))
    const name = await screen.findByLabelText('Name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Passion 2029')
    await save()
    await screen.findByText('Passion 2029 was saved.')
    await act(() => router.navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: '31' } }))
    expect(await screen.findByText((_, element) => element?.tagName === 'P' && element.textContent === 'Part of Passion 2029')).toBeTruthy()
  })

  it('keeps the values and names an unexpected failure', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await userEvent.type(screen.getByLabelText('Description (optional)'), 'Johannes')
    await save()
    const alert = await screen.findByText('The server did not answer. Try again in a moment.')
    expect(alert.closest('[role="alert"]')).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Passion')
    expect(screen.getByLabelText<HTMLTextAreaElement>('Description (optional)').value).toBe('Johannes')
  })

  it('names the reason when a refusal names no field of the form', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [{ field: 'body', code: 'invalid' }] }, { status: 422 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await save()
    expect(await screen.findByText('This value is not valid.')).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Passion')
  })

  it('returns the focus to "Save" after a failed save', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Sommer')
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressWithFocusOnBody(button)
    expect(await screen.findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    await waitFor(() => expect(isLocked(button)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(button))
  })

  it('returns the focus to "Save" when a refusal names no field of the form', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [] }, { status: 422 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Sommer')
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    await pressWithFocusOnBody(button)
    expect(await screen.findByText('This was not accepted. Note your entries and reload the page, because it then loses them.')).toBeTruthy()
    await waitFor(() => expect(isLocked(button)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(button))
  })

  it('sends a save without a session to the sign-in page', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => new HttpResponse(null, { status: 401 })))
    const { router } = renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await save()
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
  })

  it('locks every field and button while saving', async () => {
    signedIn()
    const pending: (() => void)[] = []
    server.use(
      http.post('*/api/projects', async () => {
        await new Promise<void>((resolve) => pending.push(resolve))
        return new HttpResponse(null, { status: 500 })
      }),
    )
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await save()
    await waitFor(() => expect(pending).toHaveLength(1))
    for (const control of [screen.getByLabelText('Name'), screen.getByLabelText('Description (optional)'), screen.getByRole('button', { name: 'Cancel' })]) {
      expect(control.matches(':disabled')).toBe(true)
    }
    expect(isLocked(screen.getByRole('button', { name: 'Save' }))).toBe(true)
    for (const answer of pending) answer()
  })

  it('cancels a new project to the gathering list', async () => {
    const requests = signedIn()
    const { router } = renderApp('/projects/new')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(requests).toEqual([])
  })

  it('cancels an existing project to its page', async () => {
    signedIn()
    const { router } = renderApp('/projects/7/edit')
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Weihnachtsoratorium' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(deutsch('project-edit-title', { name: 'Weihnachtsoratorium' })).toBe('Weihnachtsoratorium bearbeiten')
  })

  it('counts a too long description after trimming white space as the server does', async () => {
    signedIn()
    server.use(http.post('*/api/projects', () => HttpResponse.json({ errors: [{ field: 'description', code: 'tooLong' }] }, { status: 422 })))
    renderApp('/projects/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Passion')
    await userEvent.click(screen.getByLabelText('Description (optional)'))
    await userEvent.paste(`\uFEFF${'x'.repeat(2009)}\u00A0`)
    await save()
    expect(await screen.findByText('The description has 2010 characters. At most 2,000 are allowed.')).toBeTruthy()
  })

  it('shows the values of the project it opens', async () => {
    signedIn([oratorio, { ...oratorio, id: 8, name: 'Passion' }])
    const { router } = renderApp('/projects/7/edit')
    await userEvent.type(await screen.findByLabelText('Name'), ' unsaved')
    await act(() => router.navigate({ to: '/projects/$projectId/edit', params: { projectId: '8' } }))
    await screen.findByRole('heading', { level: 1, name: 'Edit Passion' })
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Passion')
  })
})

describe('deletion of a project', () => {
  it('names what goes with the project and how many gatherings stay', async () => {
    signedIn([spanned(4), { ...spanned(1), id: 8, name: 'Passion' }, { ...oratorio, id: 9, name: 'Johannespassion' }])
    const { router } = renderApp('/projects/7/edit')
    const removes = 'This also removes the shortlist, the line-up, the asked members and the links to the project.'
    expect(await screen.findByText(`${removes} The 4 gatherings stay with everyone who stands at them.`)).toBeTruthy()
    await act(() => router.navigate({ to: '/projects/$projectId/edit', params: { projectId: '8' } }))
    expect(await screen.findByText(`${removes} The gathering stays with everyone who stands at it.`)).toBeTruthy()
    await act(() => router.navigate({ to: '/projects/$projectId/edit', params: { projectId: '9' } }))
    expect(await screen.findByText(removes)).toBeTruthy()
    expect(deutsch('project-delete-removes')).toBe('Das entfernt auch Vorgemerkte, Mitwirkende, Angefragte und die Links zum Projekt.')
    expect(deutsch('project-delete-consequence', { count: 4 })).toBe('Die 4 Treffen bleiben mit allen, die daran stehen.')
    expect(deutsch('project-delete-consequence', { count: 1 })).toBe('Das Treffen bleibt mit allen, die daran stehen.')
  })

  it('asks with the sentence of the section and sends nothing before the confirmation', async () => {
    const requests = signedIn([oratorio])
    renderApp('/projects/7/edit')
    await openQuestion('Delete project')
    expect(
      screen.getByRole('alertdialog', { name: 'Delete Weihnachtsoratorium?', description: 'This also removes the shortlist, the line-up, the asked members and the links to the project.' }),
    ).toBeTruthy()
    await closeQuestion()
    expect(requests).toEqual([])
    const trigger = screen.getByRole('button', { name: 'Delete project' })
    expect(trigger.getAttribute('data-variant')).toBe('outline')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    expect(deutsch('project-delete')).toBe('Projekt löschen')
    expect(deutsch('project-delete-title', { name: 'Weihnachtsoratorium' })).toBe('Weihnachtsoratorium löschen?')
  })

  it('deletes after the confirmation and reports it on the gathering list', async () => {
    const requests = signedIn()
    const { router } = renderApp('/projects/7/edit')
    await confirmQuestion('Delete project')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(requests).toEqual(['delete'])
    const alert = await screen.findByText('Weihnachtsoratorium was deleted.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(router.state.location.href).toBe('/gatherings')
    expect(deutsch('gatherings-deleted', { name: 'Weihnachtsoratorium' })).toBe('Weihnachtsoratorium ist gelöscht.')
    await act(() => router.navigate({ to: '/projects/new' }))
    await screen.findByRole('heading', { level: 1, name: 'Create project' })
    act(() => router.history.back())
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    expect(screen.queryByText('Weihnachtsoratorium was deleted.')).toBeNull()
  })

  it('opens the gathering list without the project while the list loads again', async () => {
    signedIn()
    const probe: Gathering = { id: 5, title: 'Probe', places: [], placesProbable: false, daysProbable: false, description: null, start: { date: '2099-12-05' }, end: { date: '2099-12-05' }, cancelled: false, deadlinePassed: false, begun: false, ended: false, projectIds: [7], projects: [{ id: 7, name: 'Weihnachtsoratorium' }] }
    const before = { upcoming: [{ gathering: probe, counts: pendingInvitations(0) }], past: [], projects: [{ ...oratorio, gatheringCount: 1 }, { ...oratorio, id: 8, name: 'Passion' }] }
    const list = heldRequest('*/api/gatherings')
    const { queryClient } = renderApp('/projects/7/edit')
    await screen.findByRole('button', { name: 'Delete project' })
    queryClient.setQueryData(getListGatheringsQueryKey(), { status: 200, data: before, headers: new Headers() })
    server.use(list.handler)
    await confirmQuestion('Delete project')
    await screen.findByText('Weihnachtsoratorium was deleted.')
    expect(list.count()).toBe(1)
    expect(screen.getByRole('link', { name: 'Passion' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Weihnachtsoratorium' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Probe' })).toBeTruthy()
    list.answer(HttpResponse.json({ upcoming: [], past: [], projects: [] }))
  })

  it('treats a project already gone as deleted and forgets it', async () => {
    signedIn()
    server.use(http.delete('*/api/projects/:id', () => new HttpResponse(null, { status: 404 })))
    const { router, queryClient } = renderApp('/projects/7/edit')
    queryClient.setQueryData(['/api/projects/8/gatherings'], { status: 200, data: { upcoming: [], pastAndCancelled: [] } })
    await confirmQuestion('Delete project')
    await waitFor(() => expect(router.state.location.pathname).toBe('/gatherings'))
    expect(queryClient.getQueryData(['/api/projects/7'])).toBeUndefined()
    expect(queryClient.getQueryState(['/api/projects/8/gatherings'])?.isInvalidated).toBe(true)
  })

  it('keeps the form behind the question when the deletion fails', async () => {
    signedIn()
    server.use(http.delete('*/api/projects/:id', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/projects/7/edit')
    await expectFailureInQuestion('Delete project')
    expect(router.state.location.pathname).toBe('/projects/7/edit')
  })
  it('leaves the form out of the history, so "Back" opens the gathering list it came from', async () => {
    signedIn()
    const { router } = renderApp(createMemoryHistory({ initialEntries: ['/gatherings', '/projects/7/edit'], initialIndex: 1 }))
    await confirmQuestion('Delete project')
    await screen.findByText('Weihnachtsoratorium was deleted.')
    const requested: string[] = []
    server.use(
      http.get('*/api/projects/:id', ({ params }) => {
        requested.push(String(params.id))
        return new HttpResponse(null, { status: 404 })
      }),
    )
    act(() => router.history.back())
    await waitFor(() => expect(router.state.location.state.deleted).toBeUndefined())
    expect(router.state.location.pathname).toBe('/gatherings')
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(requested).toEqual([])
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })

  it('shows the page for a missing record when "Back" reaches the page of the deleted project', async () => {
    signedIn()
    const { router } = renderApp(createMemoryHistory({ initialEntries: ['/gatherings', '/projects/7', '/projects/7/edit'], initialIndex: 2 }))
    await confirmQuestion('Delete project')
    await screen.findByText('Weihnachtsoratorium was deleted.')
    const requested: string[] = []
    server.use(
      http.get('*/api/projects/:id', ({ params }) => {
        requested.push(String(params.id))
        return new HttpResponse(null, { status: 404 })
      }),
    )
    act(() => router.history.back())
    await waitFor(() => expect(requested).toEqual(['7']))
    expect(await screen.findByRole('heading', { level: 1, name: 'This page does not exist' })).toBeTruthy()
    expect(screen.getByText('Perhaps the project was deleted.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/7')
    expect(screen.queryByRole('heading', { level: 1, name: 'Edit Weihnachtsoratorium' })).toBeNull()
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })
})

describe('page of a project', () => {
  it('shows name, line, action and no description', async () => {
    signedIn()
    const { container } = renderApp('/projects/7')
    expect(await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })).toBeTruthy()
    expect(await screen.findByText('No gatherings yet. Create one or tick this project in the form of an existing gathering.')).toBeTruthy()
    expect(screen.getByRole('main').textContent.split('No gatherings yet')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Edit project' }).getAttribute('data-variant')).toBe('outline')
    expect(screen.queryByRole('button', { name: 'Read more' })).toBeNull()
    expect(screen.getByRole('main').querySelector('[data-variant="success"]')).toBeNull()
    expect(document.title).toContain('Weihnachtsoratorium')
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-no-gatherings')).toBe('Noch keine Treffen')
    expect(deutsch('project-edit')).toBe('Projekt bearbeiten')
  })

  it('cuts a long description until the organizer asks for all of it', async () => {
    const description = `${'Bach '.repeat(300)}\nKantate`
    signedIn([{ ...oratorio, description: description.slice(0, 2000) }])
    renderApp('/projects/7')
    const text = await screen.findByText(/^Bach Bach/)
    expect(text.className).toContain('line-clamp-8')
    expect(text.className).toContain('whitespace-pre-line')
    await userEvent.click(screen.getByRole('button', { name: 'Read more' }))
    expect(text.className).not.toContain('line-clamp-8')
    expect(screen.queryByRole('button', { name: 'Read more' })).toBeNull()
    expect(document.activeElement).toBe(text)
    expect(deutsch('project-read-more')).toBe('Weiterlesen')
  })

  it('counts characters, not code units, of a description', async () => {
    signedIn([{ ...oratorio, description: '🎵'.repeat(500) }])
    renderApp('/projects/7')
    await screen.findByText(/^🎵/)
    expect(screen.queryByRole('button', { name: 'Read more' })).toBeNull()
  })

  it('wraps a long name', async () => {
    signedIn([{ ...oratorio, name: 'x'.repeat(100) }])
    renderApp('/projects/7')
    expect((await screen.findByRole('heading', { level: 1 })).className).toContain('break-words')
  })

  it('opens the form from its action', async () => {
    signedIn()
    const { router } = renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('link', { name: 'Edit project' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7/edit'))
  })

  it('shows no saved alert again after Back', async () => {
    signedIn()
    const { router } = renderApp('/projects/7/edit')
    await screen.findByRole('heading', { level: 1, name: 'Edit Weihnachtsoratorium' })
    await save()
    expect(await screen.findByText('Weihnachtsoratorium was saved.')).toBeTruthy()
    await userEvent.click(screen.getByRole('link', { name: 'Edit project' }))
    await screen.findByRole('heading', { level: 1, name: 'Edit Weihnachtsoratorium' })
    act(() => router.history.back())
    await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    expect(screen.queryByText('Weihnachtsoratorium was saved.')).toBeNull()
  })

  it('shows the span and the number of gatherings below the name', async () => {
    signedIn([{ ...spanned(4), firstDay: '2026-12-04', lastDay: '2026-12-20' }])
    renderApp('/projects/7')
    expect(await screen.findByText('Fri, December 4 – Sun, December 20, 2026, 4 gatherings')).toBeTruthy()
  })

  it('cuts a description that grows on a refetch', async () => {
    signedIn()
    const { queryClient } = renderApp('/projects/7')
    await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    server.use(http.get('*/api/projects/:id', () => HttpResponse.json({ ...oratorio, description: 'x'.repeat(2000) })))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/projects/7'] }))
    expect(await screen.findByRole('button', { name: 'Read more' })).toBeTruthy()
  })
})

describe('gatherings of a project', () => {
  it('invites to create the first gathering', async () => {
    signedIn()
    const { container } = renderApp('/projects/7')
    expect(await screen.findByText('No gatherings yet. Create one or tick this project in the form of an existing gathering.')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Gatherings' })).toBeTruthy()
    const create = screen.getByRole('link', { name: 'Create gathering' })
    expect(create.getAttribute('data-variant')).toBe('outline')
    expect(create.getAttribute('href')).toBe('/gatherings/new?project=7')
    expect(screen.queryByRole('heading', { name: 'Upcoming' })).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-gatherings-none')).toBe('Noch keine Treffen. Lege eines an oder hake dieses Projekt im Formular eines vorhandenen Treffens an.')
  })

  it.each([
    { upcoming: 1, past: 0, open: 1, more: undefined },
    { upcoming: 4, past: 0, open: 4, more: undefined },
    { upcoming: 5, past: 0, open: 3, more: 'More upcoming gatherings (2)' },
    { upcoming: 5, past: 3, open: 3, more: 'More upcoming gatherings (2)' },
    { upcoming: 14, past: 6, open: 3, more: 'More upcoming gatherings (11)' },
  ])('shows $upcoming upcoming and $past past gatherings', async ({ upcoming, past, open, more }) => {
    signedIn([spanned(upcoming + past)])
    withGatherings({
      upcoming: Array.from({ length: upcoming }, (_, index) => entry(index + 5)),
      pastAndCancelled: Array.from({ length: past }, (_, index) => entry(index + 1, index === 0 ? { cancelled: true } : { begun: true, ended: true })),
    })
    renderApp('/projects/7')
    const heading = await screen.findByRole('heading', { level: 3, name: 'Upcoming' })
    expect(heading.className).toContain('font-sans')
    expect(screen.getByRole('link', { name: 'Create gathering' }).getAttribute('data-variant')).toBe('outline')
    expect(screen.getAllByRole('link', { name: /^Probe/ })).toHaveLength(open)
    const triggers = within(screen.getByRole('main')).queryAllByRole('button', { expanded: false })
    expect(triggers.map((trigger) => trigger.textContent)).toEqual([more, past > 0 ? `Past and cancelled (${past})` : undefined].filter(Boolean))
  })

  it('opens past and cancelled gatherings on request', async () => {
    signedIn([spanned(3)])
    withGatherings({ upcoming: [entry(5)], pastAndCancelled: [entry(2, { cancelled: true }), entry(1, { ended: true })] })
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Past and cancelled (2)' })
    expect(trigger.closest('h3')).toBeTruthy()
    await userEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getAllByRole('link', { name: /^Probe/ }).map((link) => link.textContent)).toEqual(['Probe 5', 'Probe 2', 'Probe 1'])
  })

  it('leaves out the upcoming part when only past gatherings remain', async () => {
    signedIn([spanned(2)])
    withGatherings({ upcoming: [], pastAndCancelled: [entry(2, { ended: true }), entry(1, { ended: true })] })
    renderApp('/projects/7')
    expect(await screen.findByRole('button', { name: 'Past and cancelled (2)' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Upcoming' })).toBeNull()
    expect(deutsch('project-past-and-cancelled', { count: 2 })).toBe('Vergangen und abgesagt (2)')
    expect(deutsch('project-more-upcoming', { count: 2 })).toBe('Weitere kommende Treffen (2)')
  })

  it('names the other projects of a gathering and never "Part of"', async () => {
    signedIn([spanned(2)])
    const projects = [
      { id: 8, name: 'Passion' },
      { id: 9, name: 'Requiem' },
      { id: 7, name: 'Weihnachtsoratorium' },
    ]
    withGatherings({ upcoming: [entry(5, { projects }, ['Passion', 'Requiem']), entry(6)], pastAndCancelled: [] })
    const { switchTo } = renderApp('/projects/7')
    const alsoIn = await screen.findByText('also in Passion and Requiem')
    expect(screen.getByRole('link', { name: 'Probe 6' })).toBeTruthy()
    expect(screen.getByRole('main').textContent).not.toMatch(/Part of/)
    switchTo('de')
    expect(alsoIn.textContent).toBe('auch in den Projekten Passion und Requiem')
  })

  it('shows a failed load of the gatherings below the head', async () => {
    signedIn()
    server.use(http.get('*/api/projects/:id/gatherings', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })).toBeTruthy()
  })

  it('creates a gathering in the project and returns to it', async () => {
    signedIn()
    server.use(getListProjectsMockHandler([oratorio]), getGetGatheringCountsMockHandler(pendingInvitations(0)))
    let sent: unknown
    server.use(
      http.post('*/api/gatherings', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(rehearsal, { status: 201 })
      }),
    )
    const { router } = renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('link', { name: 'Create gathering' }))
    const tick = await screen.findByRole('checkbox', { name: 'Weihnachtsoratorium' })
    expect(tick.getAttribute('aria-checked')).toBe('true')
    await userEvent.type(screen.getByLabelText('Title'), 'Probe')
    await userEvent.type(screen.getByRole('combobox', { name: 'Places (optional)' }), 'Wernigerode')
    await chooseToday('First day')
    await chooseToday('Last day')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(sent).toMatchObject({ title: 'Probe', projectIds: [7] })
    const alert = await screen.findByText('Probe, Sat, December 5, 2026 saved.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
  })

  it('cancels a gathering created from the project to the project', async () => {
    signedIn()
    server.use(getListProjectsMockHandler([oratorio]))
    const { router } = renderApp('/gatherings/new?project=7')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
  })
})

describe('line-up of a project', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.documentElement.style.fontSize = ''
  })

  it('shows an empty line-up with the way to set it', async () => {
    signedIn()
    const { container } = renderApp('/projects/7')
    const heading = await screen.findByRole('heading', { level: 2, name: 'Line-up (0)' })
    const section = heading.closest('section')!
    expect(within(section).getByText('Nobody is in the line-up yet.')).toBeTruthy()
    const edit = within(section).getByRole('link', { name: 'Set line-up' })
    expect(edit.getAttribute('data-variant')).toBe('outline')
    expect(heading.compareDocumentPosition(screen.getByRole('heading', { level: 2, name: 'Gatherings' })) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
    expect(await violations(container)).toEqual([])
    expect(edit.getAttribute('href')).toBe('/projects/7/line-up')
    expect(deutsch('line-up-title', { count: 25 })).toBe('Mitwirkende (25)')
    expect(deutsch('line-up-set')).toBe('Mitwirkende festlegen')
    expect(deutsch('line-up-empty')).toBe('Noch niemand wirkt mit.')
  })

  it('lists five members as one list without sections, an inactive one marked', async () => {
    signedIn()
    withLineUp(lineUp(5, () => null, [0]))
    renderApp('/projects/7')
    const heading = await screen.findByRole('heading', { level: 2, name: 'Line-up (5)' })
    const section = heading.closest('section')!
    expect(within(section).getByText('one of them inactive')).toBeTruthy()
    expect(within(section).queryAllByRole('heading', { level: 3 })).toEqual([])
    const items = within(section).getAllByRole('listitem').map((item) => item.textContent)
    expect(items).toEqual(['First0 Last00 Inactive', 'First1 Last01', 'First2 Last02', 'First3 Last03', 'First4 Last04'])
    expect(deutsch('line-up-inactive', { count: 1 })).toBe('davon eines inaktiv')
    expect(deutsch('line-up-inactive', { count: 2 })).toBe('davon 2 inaktiv')
  })

  it('counts the forms of sheet music of a line-up with an inactive member', async () => {
    signedIn()
    withLineUp(lineUp(6, () => null, [0]).map((member, index) => Object.assign(member, { sheetMusicForm: index < 3 ? 'paper' : index < 5 ? 'digital' : null })))
    renderApp('/projects/7')
    const line = await screen.findByText('Sheet music: 3 on paper, 2 digital, 1 not specified')
    expect(line.previousElementSibling?.textContent).toBe('one of them inactive')
    const parts = [deutsch('line-up-sheet-music-paper', { count: 3 }), deutsch('line-up-sheet-music-digital', { count: 2 }), deutsch('line-up-sheet-music-none', { count: 1 })].join(', ')
    expect(deutsch('line-up-sheet-music', { parts })).toBe('Noten: 3 auf Papier, 2 digital, 1 ohne Angabe')
  })

  it('leaves out a form of sheet music that nobody uses', async () => {
    signedIn()
    withLineUp(lineUp(5).map((member, index) => Object.assign(member, { sheetMusicForm: index < 4 ? 'paper' : null })))
    renderApp('/projects/7')
    expect(await screen.findByText('Sheet music: 4 on paper, 1 not specified')).toBeTruthy()
  })

  it('shows no line about sheet music while no member of the line-up has a form', async () => {
    signedIn()
    withLineUp(lineUp(5))
    renderApp('/projects/7')
    await screen.findByText('First4 Last04')
    expect(screen.queryByText(/Sheet music/)).toBeNull()
  })

  it('groups 25 members by section with those without a section last', async () => {
    signedIn()
    containersOf(1280)
    withLineUp(
      lineUp(25, (index) => (index < 4 ? 1 : index < 10 ? 2 : index < 12 ? null : 1), [1, 5]),
      [soprano, alto],
    )
    renderApp('/projects/7')
    const heading = await screen.findByRole('heading', { level: 2, name: 'Line-up (25)' })
    const section = heading.closest('section')!
    expect(within(section).getByText('2 of them inactive')).toBeTruthy()
    expect(within(section).getAllByRole('heading', { level: 3 }).map((group) => group.textContent)).toEqual(['Soprano (17)', 'Alto (6)', 'No section (2)'])
    expect(within(section).getByRole('heading', { level: 3, name: 'Soprano (17)' }).className).not.toContain('font-sans')
    const altos = within(section).getByRole('heading', { level: 3, name: 'Alto (6)' }).nextElementSibling as HTMLElement
    expect(altos.tagName).toBe('UL')
    expect(within(altos).getAllByRole('listitem')[1]!.textContent).toBe('First5 Last05 Inactive')
    expect(deutsch('line-up-no-section', { count: 2 })).toBe('Ohne Register (2)')
  })

  it('shows how each member stands behind the name in a group, leaving out parts with 0', async () => {
    signedIn()
    const [first, second, third] = lineUp(3, () => 2, [1])
    withLineUp(
      [
        { ...first!, counts: standing(3, 0, 1, 0) },
        { ...second!, counts: standing(1, 0, 0, 2) },
        third!,
      ],
      [soprano, alto],
    )
    renderApp('/projects/7')
    const altos = (await screen.findByRole('heading', { level: 3, name: 'Alto (3)' })).nextElementSibling as HTMLElement
    const items = within(altos).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['First0 Last00 3 yes, 1 no', 'First1 Last01 1 yes, 2 pending Inactive', 'First2 Last02'])
    expect(within(items[0]!).getByText('3 yes, 1 no').className).toContain('text-muted-foreground')
    expect([...items[2]!.children].map((child) => child.tagName)).toEqual(['A'])
    expect(['accepted', 'tentative', 'declined', 'pending'].map((status) => deutsch(`line-up-count-${status}`, { count: 1 }))).toEqual(['1 Ja', '1 vielleicht', '1 Nein', '1 offen'])
  })

  it('shows every part of the counts in the list without groups', async () => {
    signedIn()
    const [first, second] = lineUp(2)
    withLineUp([
      { ...first!, counts: standing(1, 2, 1, 4) },
      { ...second!, counts: standing(2, 0, 0, 0) },
    ])
    renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (2)' })).closest('section')!
    expect(within(section).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['First0 Last00 1 yes, 2 maybe, 1 no, 4 pending', 'First1 Last01 2 yes'])
  })

  it('counts sixty members and names the inactive ones', async () => {
    signedIn()
    containersOf(1280)
    withLineUp(lineUp(60, (index) => (index % 2 === 0 ? 1 : 2), [3, 4, 5]), [soprano, alto])
    renderApp('/projects/7')
    expect(await screen.findByRole('heading', { level: 2, name: 'Line-up (60)' })).toBeTruthy()
    expect(screen.getByText('3 of them inactive')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Soprano (30)' })).toBeTruthy()
  })

  it('folds every group behind its trigger in a narrow container from 24 members on', async () => {
    signedIn()
    containersOf(390)
    withLineUp(lineUp(24, (index) => (index < 18 ? 1 : 2)), [soprano, alto])
    const { container } = renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (24)' })).closest('section')!
    await waitFor(() => expect(groupTriggers(section)).toEqual(['Soprano, 18 in the line-up false', 'Alto, 6 in the line-up false']))
    for (const button of within(section).getAllByRole('button', { expanded: false })) expect(button.parentElement!.tagName).toBe('H3')
    expect(within(section).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Soprano, 18 in the line-up', 'Alto, 6 in the line-up'])
    expect(within(section).queryAllByRole('listitem')).toEqual([])
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-group-trigger', { name: 'Alt', count: 6 })).toBe('Alt, 6 Mitwirkende')
    expect(deutsch('line-up-no-section-trigger', { count: 2 })).toBe('Ohne Register, 2 Mitwirkende')
  })

  it('shows every group open without a trigger below 24 members in a narrow container', async () => {
    signedIn()
    containersOf(390)
    withLineUp(lineUp(23, (index) => (index < 17 ? 1 : 2)), [soprano, alto])
    renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (23)' })).closest('section')!
    expect(within(section).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Soprano (17)', 'Alto (6)'])
    expect(within(section).getAllByRole('listitem')).toHaveLength(23)
    expect(groupTriggers(section)).toEqual([])
  })

  it('shows every group open in a wide container and folds them when the container narrows', async () => {
    signedIn()
    const resize = containersOf(1280)
    withLineUp(lineUp(60, (index) => (index % 3) + 1), [soprano, alto, { id: 3, name: 'Tenor' }])
    renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (60)' })).closest('section')!
    expect(within(section).getAllByRole('listitem')).toHaveLength(60)
    expect(groupTriggers(section)).toEqual([])
    resize(390)
    expect(groupTriggers(section)).toEqual(['Soprano, 20 in the line-up false', 'Alto, 20 in the line-up false', 'Tenor, 20 in the line-up false'])
    await userEvent.click(within(section).getByRole('button', { name: 'Alto, 20 in the line-up' }))
    await userEvent.click(within(section).getByRole('button', { name: 'Alto, 20 in the line-up' }))
    resize(1280)
    expect(groupTriggers(section)).toEqual([])
    expect(within(section).getAllByRole('listitem')).toHaveLength(60)
  })

  it('folds the group without a section like the others', async () => {
    signedIn()
    containersOf(390)
    withLineUp(lineUp(30, (index) => (index < 2 ? null : index < 20 ? 1 : 2)), [soprano, alto])
    renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (30)' })).closest('section')!
    await waitFor(() => expect(groupTriggers(section)).toEqual(['Soprano, 18 in the line-up false', 'Alto, 10 in the line-up false', 'No section, 2 in the line-up false']))
  })

  it('never folds the list of an ensemble without sections', async () => {
    signedIn()
    containersOf(390)
    withLineUp(lineUp(60))
    renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (60)' })).closest('section')!
    expect(within(section).getAllByRole('listitem')).toHaveLength(60)
    expect(groupTriggers(section)).toEqual([])
  })

  it('opens one group on a press and remembers it across projects', async () => {
    signedIn([oratorio, { ...oratorio, id: 8, name: 'Passion' }])
    containersOf(390)
    withLineUp(lineUp(24, (index) => (index < 18 ? 1 : 2)), [soprano, alto])
    renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (24)' })).closest('section')!
    const trigger = await within(section).findByRole('button', { name: 'Alto, 6 in the line-up' })
    await userEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(within(section).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['First18 Last18', 'First19 Last19', 'First20 Last20', 'First21 Last21', 'First22 Last22', 'First23 Last23'])
    expect(within(section).getByRole('button', { name: 'Soprano, 18 in the line-up' }).getAttribute('aria-expanded')).toBe('false')
    cleanup()
    renderApp('/projects/8')
    const other = (await screen.findByRole('heading', { level: 2, name: 'Line-up (24)' })).closest('section')!
    await waitFor(() => expect(groupTriggers(other)).toEqual(['Soprano, 18 in the line-up false', 'Alto, 6 in the line-up true']))
  })

  it('keeps a stored choice open on another project when the storage can no longer be read', async () => {
    signedIn([oratorio, { ...oratorio, id: 8, name: 'Passion' }])
    containersOf(390)
    withLineUp(lineUp(30, (index) => (index < 24 ? 1 : 2)), [soprano, alto])
    const { router } = renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('button', { name: 'Alto, 6 in the line-up' }))
    vi.stubGlobal('localStorage', blockedStorage)
    await act(() => router.navigate({ to: '/projects/$projectId', params: { projectId: '8' } }))
    const other = (await screen.findByRole('heading', { level: 1, name: 'Passion' })).closest('main')!
    await waitFor(() => expect(groupTriggers(other)).toEqual(['Soprano, 24 in the line-up false', 'Alto, 6 in the line-up true']))
  })

  it('opens a group while the storage of the device is blocked and keeps it open on another project', async () => {
    signedIn([oratorio, { ...oratorio, id: 8, name: 'Passion' }])
    containersOf(390)
    vi.stubGlobal('localStorage', blockedStorage)
    withLineUp(lineUp(30, (index) => (index < 24 ? 1 : 2)), [soprano, alto])
    const { router } = renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Alto, 6 in the line-up' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
    await act(() => router.navigate({ to: '/projects/$projectId', params: { projectId: '8' } }))
    const other = (await screen.findByRole('heading', { level: 1, name: 'Passion' })).closest('main')!
    await waitFor(() => expect(groupTriggers(other)).toEqual(['Soprano, 24 in the line-up false', 'Alto, 6 in the line-up true']))
  })

  it('follows a group opened in another tab', async () => {
    signedIn()
    containersOf(390)
    withLineUp(lineUp(24, (index) => (index < 18 ? 1 : 2)), [soprano, alto])
    renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (24)' })).closest('section')!
    await waitFor(() => expect(groupTriggers(section)).toEqual(['Soprano, 18 in the line-up false', 'Alto, 6 in the line-up false']))
    localStorage.setItem('adunata.line-up-open', '{"2":true}')
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'adunata.line-up-open' })))
    expect(groupTriggers(section)).toEqual(['Soprano, 18 in the line-up false', 'Alto, 6 in the line-up true'])
  })

  it('opens the page of a member from a name', async () => {
    signedIn()
    withLineUp([{ memberId: 2, firstName: 'Clara', lastName: 'Grün', sectionId: null, active: true, counts: { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }, lapsingAcceptances: 0, notifiable: false, remindable: false, linkActive: false }])
    server.use(getGetLineUpEntryMockHandler({ memberId: 2, firstName: 'Clara', lastName: 'Grün', active: true, asked: false, link: null, gatherings: [], declines: [], notifiable: false, remindable: false }))
    const { router } = renderApp('/projects/7')
    const name = await screen.findByRole('link', { name: 'Clara Grün' })
    expect(name.getAttribute('href')).toBe('/projects/7/members/2')
    await userEvent.click(name)
    expect(await screen.findByRole('heading', { level: 1, name: 'Clara Grün in Weihnachtsoratorium' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/7/members/2')
  })

  it('names a member taken out of the line-up on arrival', async () => {
    signedIn()
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    history.push('/projects/7', { lineUpRemoved: 'Clara Grün' })
    renderApp(history)
    const alert = await screen.findByText('Clara Grün was removed from the line-up.')
    expect(alert.closest('[data-slot="alert"]')!.getAttribute('data-variant')).toBe('success')
    expect(alert.closest('[data-arrival-focus]')).toBeTruthy()
    expect(deutsch('line-up-member-removed', { name: 'Clara Grün' })).toBe('Clara Grün ist aus den Mitwirkenden genommen.')
  })

  it('shows no line about inactive members while everyone is active', async () => {
    signedIn()
    withLineUp(lineUp(3))
    renderApp('/projects/7')
    await screen.findByRole('heading', { level: 2, name: 'Line-up (3)' })
    expect(screen.queryByText(/of them inactive/)).toBeNull()
  })

  it('names the members of the line-up at a gathering created from the project', async () => {
    signedIn()
    server.use(getListProjectsMockHandler([oratorio]))
    withLineUp(lineUp(3))
    server.use(getGetGatheringCountsMockHandler(pendingInvitations(3)), http.post('*/api/gatherings', () => HttpResponse.json(rehearsal, { status: 201 })))
    const { router } = renderApp('/gatherings/new?project=7')
    expect(await screen.findByText('3 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.')).toBeTruthy()
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
    await userEvent.type(screen.getByRole('combobox', { name: 'Places (optional)' }), 'Wernigerode')
    await chooseToday('First day')
    await chooseToday('Last day')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    const alert = await screen.findByText('Probe, Sat, December 5, 2026 saved. 3 members of the line-up stand at it, not notified yet.')
    await waitFor(() => expect(alert.closest('[data-slot="alert"]')).toBe(document.activeElement))
    expect(deutsch('line-up-gathering-saved', { count: 3 })).toBe('3 Mitwirkende stehen daran, noch nicht benachrichtigt.')
  })

  it('names only the saved gathering when its counts fail to load after the save', async () => {
    signedIn()
    server.use(
      getListProjectsMockHandler([oratorio]),
      http.get('*/api/gatherings/:id/counts', () => new HttpResponse(null, { status: 500 })),
      http.post('*/api/gatherings', () => HttpResponse.json(rehearsal, { status: 201 })),
    )
    const { router } = renderApp('/gatherings/new?project=7')
    await userEvent.type(await screen.findByLabelText('Title'), 'Probe')
    await userEvent.type(screen.getByRole('combobox', { name: 'Places (optional)' }), 'Wernigerode')
    await chooseToday('First day')
    await chooseToday('Last day')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/7'))
    expect(await screen.findByText('Probe, Sat, December 5, 2026 saved.')).toBeTruthy()
  })

  it('names the saved line-up on arrival', async () => {
    signedIn()
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    history.push('/projects/7', { lineUpSaved: { joined: 2, removed: 0 } })
    renderApp(history)
    const alert = await screen.findByText('Line-up saved. 2 joined and are not notified yet.')
    expect(alert.closest('[data-arrival-focus]')).toBeTruthy()
    expect(deutsch('line-up-saved-joined', { count: 2 })).toBe('Mitwirkende gespeichert. 2 kommen dazu und sind noch nicht benachrichtigt.')
    expect(deutsch('line-up-saved')).toBe('Mitwirkende gespeichert.')
  })
})

const failures: [string, () => Response][] = [
  ['an error', () => new HttpResponse(null, { status: 500 })],
  ['no answer', () => HttpResponse.error()],
]

const retryInLineUp = () => within(document.getElementById('line-up-heading')!.closest('section')!).getByRole<HTMLButtonElement>('button', { name: 'Try again' })

describe('retry of a failed part of a project', () => {
  it('moves the focus to the heading "Gatherings" once its gatherings load', async () => {
    signedIn()
    withGatherings({ upcoming: [entry(5)], pastAndCancelled: [] })
    server.use(http.get('*/api/projects/7/gatherings', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await screen.findByRole('link', { name: 'Probe 5' })
    await waitFor(() => expect(focusedHeading()).toBe('H2 Gatherings'))
  })

  it('moves the focus to the heading with the count once the line-up loads', async () => {
    signedIn()
    withLineUp(lineUp(3))
    server.use(http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(focusedHeading()).toBe('H2 Line-up (3)'))
  })

  it.each(failures)('moves the focus to the heading of the loaded asked members after %s', async (_failure, answer) => {
    signedIn()
    server.use(getListAskedMockHandler(askedMembers(1)))
    server.use(http.get('*/api/projects/7/asked', answer, { once: true }))
    renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(focusedHeading()).toBe('H2 Asked (1)'))
  })

  it('moves the focus to the main heading once the section "Asked" leaves the page', async () => {
    signedIn()
    server.use(http.get('*/api/projects/7/asked', () => new HttpResponse(null, { status: 500 }), { once: true }))
    renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: /^Asked/ })).toBeNull())
    await waitFor(() => expect(focusedHeading()).toBe('H1 Weihnachtsoratorium'))
  })
})

const retryInGatherings = () => within(screen.getByRole('heading', { level: 2, name: 'Gatherings' }).closest('section')!).getByRole<HTMLButtonElement>('button', { name: 'Try again' })

async function retryGatheringsThenLineUp(failure: () => Response) {
  signedIn()
  server.use(http.get('*/api/projects/7/gatherings', failure), http.get('*/api/projects/7/line-up', failure))
  const { queryClient } = renderApp('/projects/7')
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Try again' })).toHaveLength(2))
  const inGatherings = retryInGatherings()
  const pressedLast = retryInLineUp()
  const answers: Record<string, (response: Response) => void> = {}
  const held = (name: string) => new Promise<Response>((resolve) => (answers[name] = resolve))
  server.use(http.get('*/api/projects/7/gatherings', () => held('gatherings')), http.get('*/api/projects/7/line-up', () => held('line-up')))
  await userEvent.click(inGatherings)
  await pressWithFocusOnBody(pressedLast)
  await waitFor(() => expect(Object.keys(answers)).toHaveLength(2))
  return {
    pressedLast,
    answerLineUp: answers['line-up']!,
    answerGatherings: async (response: Response) => {
      answers['gatherings']!(response)
      await waitFor(() => expect(queryClient.isFetching({ queryKey: ['/api/projects/7/gatherings'] })).toBe(0))
    },
  }
}

async function gatheringsLoadBeforeLineUpAnswers() {
  const { answerGatherings, ...retries } = await retryGatheringsThenLineUp(() => HttpResponse.error())
  await answerGatherings(HttpResponse.json({ upcoming: [], pastAndCancelled: [] }))
  await screen.findByText(/^No gatherings yet/)
  return retries
}

async function gatheringsFailBeforeLineUpAnswers(failure: () => Response) {
  const { answerGatherings, ...retries } = await retryGatheringsThenLineUp(failure)
  await answerGatherings(failure())
  await waitFor(() => expect(isLocked(retryInGatherings())).toBe(false))
  await act(resultRendered)
  expect(document.activeElement).toBe(retryInLineUp())
  return retries
}

describe('two failed parts of a project', () => {
  it('returns the focus to the "Try again" pressed last when it fails after the other one loaded', async () => {
    const { pressedLast, answerLineUp } = await gatheringsLoadBeforeLineUpAnswers()
    answerLineUp(HttpResponse.error())
    await waitFor(() => expect(isLocked(retryInLineUp())).toBe(false))
    expect(pressedLast.isConnected).toBe(true)
    await waitFor(() => expect(document.activeElement).toBe(retryInLineUp()))
  })

  it('moves the focus to the heading of the part retried last when it loads after the other one', async () => {
    const { answerLineUp } = await gatheringsLoadBeforeLineUpAnswers()
    answerLineUp(HttpResponse.json([]))
    await waitFor(() => expect(focusedHeading()).toBe('H2 Line-up (0)'))
  })

  it.each(failures)('moves the focus to the heading of the part retried last when it loads after the other one failed with %s', async (_failure, failure) => {
    const { answerLineUp } = await gatheringsFailBeforeLineUpAnswers(failure)
    answerLineUp(HttpResponse.json([]))
    await waitFor(() => expect(focusedHeading()).toBe('H2 Line-up (0)'))
  })

  it.each(failures)('returns the focus to the "Try again" pressed last when both fail again with %s', async (_failure, failure) => {
    const { answerLineUp } = await gatheringsFailBeforeLineUpAnswers(failure)
    answerLineUp(failure())
    await waitFor(() => expect(isLocked(retryInLineUp())).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(retryInLineUp()))
  })

  it('moves the focus to "Try again" in the section "Asked" when the retry of the line-up loads all but the asked members', async () => {
    signedIn()
    server.use(http.get('*/api/projects/7/asked', () => new HttpResponse(null, { status: 500 })), http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 }), { once: true }))
    const { queryClient } = renderApp('/projects/7')
    await oneAlertInLineUp(queryClient, ['/api/projects/7/asked', '/api/projects/7/line-up'])
    const answers: ((response: Response) => void)[] = []
    server.use(http.get('*/api/projects/7/asked', () => new Promise<Response>((resolve) => answers.push(resolve))))
    await userEvent.click(retryInLineUp())
    await waitFor(() => expect(answers).toHaveLength(1))
    answers[0]!(new HttpResponse(null, { status: 500 }))
    const section = (await screen.findByRole('heading', { level: 2, name: 'Asked' })).closest('section')!
    await waitFor(() => expect(document.activeElement).toBe(within(section).getByRole('button', { name: 'Try again' })))
  })

  it('leaves the focus on the main area when only the asked members fail again after a press on the skip link', async () => {
    signedIn()
    server.use(http.get('*/api/projects/7/asked', () => new HttpResponse(null, { status: 500 })), http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 }), { once: true }))
    const { queryClient } = renderApp('/projects/7')
    await oneAlertInLineUp(queryClient, ['/api/projects/7/asked', '/api/projects/7/line-up'])
    const answers: ((response: Response) => void)[] = []
    server.use(http.get('*/api/projects/7/asked', () => new Promise<Response>((resolve) => answers.push(resolve))))
    await userEvent.click(retryInLineUp())
    await pressSkipLink()
    await waitFor(() => expect(answers).toHaveLength(1))
    answers[0]!(new HttpResponse(null, { status: 500 }))
    const section = (await screen.findByRole('heading', { level: 2, name: 'Asked' })).closest('section')!
    await within(section).findByRole('button', { name: 'Try again' })
    await act(resultRendered)
    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  it('moves the focus to "Try again" in the section "Asked" and not to the one of the gatherings that failed again before it', async () => {
    signedIn()
    server.use(
      http.get('*/api/projects/7/asked', () => new HttpResponse(null, { status: 500 })),
      http.get('*/api/projects/7/gatherings', () => HttpResponse.error()),
      http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 }), { once: true }),
    )
    renderApp('/projects/7')
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Try again' })).toHaveLength(2))
    const answers: Record<string, (response: Response) => void> = {}
    const held = (name: string) => new Promise<Response>((resolve) => (answers[name] = resolve))
    server.use(http.get('*/api/projects/7/asked', () => held('asked')), http.get('*/api/projects/7/gatherings', () => held('gatherings')))
    await userEvent.click(retryInGatherings())
    await userEvent.click(retryInLineUp())
    await waitFor(() => expect(Object.keys(answers)).toHaveLength(2))
    answers['gatherings']!(HttpResponse.error())
    await waitFor(() => expect(isLocked(retryInGatherings())).toBe(false))
    answers['asked']!(new HttpResponse(null, { status: 500 }))
    const section = (await screen.findByRole('heading', { level: 2, name: 'Asked' })).closest('section')!
    await waitFor(() => expect(document.activeElement).toBe(within(section).getByRole('button', { name: 'Try again' })))
  })

  it('moves the focus to "Try again" in the section "Asked" and not to the one of the gatherings that fail for the first time during the retry of the line-up', async () => {
    signedIn()
    const answers: Record<string, (response: Response) => void> = {}
    const held = (name: string) => new Promise<Response>((resolve) => (answers[name] = resolve))
    server.use(
      http.get('*/api/projects/7/asked', () => new HttpResponse(null, { status: 500 })),
      http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })),
      http.get('*/api/projects/7/gatherings', () => held('gatherings')),
    )
    const { queryClient } = renderApp('/projects/7')
    await oneAlertInLineUp(queryClient, ['/api/projects/7/asked', '/api/projects/7/line-up'])
    server.use(http.get('*/api/projects/7/asked', () => held('asked')), http.get('*/api/projects/7/line-up', () => held('line-up')))
    await pressWithFocusOnBody(retryInLineUp())
    await waitFor(() => expect(Object.keys(answers)).toHaveLength(3))
    answers['gatherings']!(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(isLocked(retryInGatherings())).toBe(false))
    answers['line-up']!(HttpResponse.json([]))
    answers['asked']!(new HttpResponse(null, { status: 500 }))
    const section = (await screen.findByRole('heading', { level: 2, name: 'Asked' })).closest('section')!
    await waitFor(() => expect(document.activeElement).toBe(within(section).getByRole('button', { name: 'Try again' })))
  })

  it('offers the line-up no second retry while one request of the first still runs', async () => {
    signedIn()
    server.use(http.get('*/api/projects/7/gatherings', () => new HttpResponse(null, { status: 500 })), http.get('*/api/projects/7/line-up', () => HttpResponse.error()))
    const { queryClient } = renderApp('/projects/7')
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Try again' })).toHaveLength(2))
    const answers: Record<string, (response: Response) => void> = {}
    const held = (name: string) => new Promise<Response>((resolve) => (answers[name] = resolve))
    server.use(http.get('*/api/projects/7/gatherings', () => held('gatherings')), http.get('*/api/projects/7/line-up', () => held('line-up')), http.get('*/api/sections', () => held('sections')))
    const pressedFirst = retryInLineUp()
    await userEvent.click(retryInGatherings())
    await userEvent.click(pressedFirst)
    await waitFor(() => expect(Object.keys(answers)).toHaveLength(3))
    const answerFirst = answers['line-up']!
    delete answers['line-up']
    answerFirst(HttpResponse.error())
    await waitFor(() => expect(queryClient.isFetching({ queryKey: ['/api/projects/7/line-up'] })).toBe(0))
    await act(resultRendered)
    expect(pressedFirst.isConnected).toBe(true)
    expect(isLocked(pressedFirst)).toBe(true)
    answers['sections']!(HttpResponse.json([]))
    await waitFor(() => expect(isLocked(pressedFirst)).toBe(false))
    server.use(getListSectionsMockHandler([]))
    await userEvent.click(pressedFirst)
    await waitFor(() => expect(answers['line-up']).toBeDefined())
    answers['gatherings']!(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(isLocked(retryInGatherings())).toBe(false))
    answers['line-up']!(HttpResponse.json([]))
    await waitFor(() => expect(queryClient.isFetching({ queryKey: ['/api/projects/7/line-up'] })).toBe(0))
    expect(isLocked(pressedFirst)).toBe(true)
    answers['gatherings']!(new HttpResponse(null, { status: 500 }))
    await waitFor(() => expect(isLocked(retryInGatherings())).toBe(false))
    answers['sections']!(HttpResponse.json([]))
    await waitFor(() => expect(focusedHeading()).toBe('H2 Line-up (0)'))
  })

  it('leaves the focus alone on another project when the organizer left the page during a retry', async () => {
    signedIn([oratorio, { ...oratorio, id: 8, name: 'Passion' }])
    server.use(http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    const { router } = renderApp('/projects/7')
    await screen.findByRole('button', { name: 'Try again' })
    const answers: ((response: Response) => void)[] = []
    server.use(http.get('*/api/projects/:id/line-up', () => new Promise<Response>((resolve) => answers.push(resolve))))
    await userEvent.click(retryInLineUp())
    await waitFor(() => expect(answers).toHaveLength(1))
    await act(() => router.navigate({ to: '/gatherings' }))
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    await act(() => router.navigate({ to: '/projects/$projectId', params: { projectId: '8' } }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Passion' })
    await waitFor(() => expect(answers).toHaveLength(2))
    await waitFor(() => expect(document.activeElement).toBe(heading))
    act(() => heading.blur())
    answers.forEach((answer) => answer(HttpResponse.error()))
    await screen.findByRole('button', { name: 'Try again' })
    await act(resultRendered)
    expect(document.activeElement).toBe(document.body)
  })

  it('leaves the focus off the heading of another project when the retry succeeds after the organizer opened it', async () => {
    const { router, answerSections } = await retryLineUpUntilSectionsAnswer()
    await act(() => router.navigate({ to: '/projects/$projectId', params: { projectId: '8' } }))
    await focusBodyOf('Passion')
    await answerSections(HttpResponse.json([]))
    await screen.findByRole('heading', { level: 2, name: 'Line-up (0)' })
    await act(resultRendered)
    expect(document.activeElement).toBe(document.body)
  })

  it('leaves the focus off the heading of another project when the organizer pressed "Try again" while that project was opening', async () => {
    const openings: ((response: Response) => void)[] = []
    const { answerSections } = await retryLineUpUntilSectionsAnswer(async (router) => {
      server.use(http.get('*/api/projects/8', () => new Promise<Response>((resolve) => openings.push(resolve))))
      act(() => void router.navigate({ to: '/projects/$projectId', params: { projectId: '8' } }))
      await waitFor(() => expect(openings).toHaveLength(1))
    })
    openings[0]!(HttpResponse.json({ ...oratorio, id: 8, name: 'Passion' }))
    await focusBodyOf('Passion')
    await answerSections(HttpResponse.json([]))
    await screen.findByRole('heading', { level: 2, name: 'Line-up (0)' })
    await act(resultRendered)
    expect(document.activeElement).toBe(document.body)
  })

  it('leaves the focus alone when the organizer left the page during the retry and came back', async () => {
    const { router, answerSections } = await retryLineUpUntilSectionsAnswer()
    await act(() => router.navigate({ to: '/projects/$projectId', params: { projectId: '8' } }))
    await screen.findByRole('heading', { level: 1, name: 'Passion' })
    act(() => router.history.back())
    await focusBodyOf('Weihnachtsoratorium')
    await answerSections(HttpResponse.error())
    await screen.findByRole('heading', { level: 2, name: 'Line-up (0)' })
    await act(resultRendered)
    expect(document.activeElement).toBe(document.body)
  })

  it('leaves the focus alone when another part fails long after a retry whose alert is gone', async () => {
    signedIn()
    server.use(http.get('*/api/projects/7/asked', () => new HttpResponse(null, { status: 500 })), http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 }), { once: true }))
    const { queryClient } = renderApp('/projects/7')
    await oneAlertInLineUp(queryClient, ['/api/projects/7/asked', '/api/projects/7/line-up'])
    const answers: ((response: Response) => void)[] = []
    server.use(http.get('*/api/projects/7/asked', () => new Promise<Response>((resolve) => answers.push(resolve))))
    await userEvent.click(retryInLineUp())
    await waitFor(() => expect(answers).toHaveLength(1))
    const heading = screen.getByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    act(() => heading.focus())
    answers[0]!(new HttpResponse(null, { status: 500 }))
    await screen.findByRole('button', { name: 'Try again' })
    await act(resultRendered)
    server.use(http.get('*/api/projects/7/asked', () => HttpResponse.json([])), http.get('*/api/projects/7/gatherings', () => HttpResponse.error()))
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/projects/7/asked'] }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull())
    act(() => heading.blur())
    await act(() => queryClient.resetQueries({ queryKey: ['/api/projects/7/gatherings'] }))
    await waitFor(() => expect(isLocked(retryInGatherings())).toBe(false))
    await act(resultRendered)
    expect(document.activeElement).toBe(document.body)
  })
})

async function retryLineUpUntilSectionsAnswer(beforePress: (router: ReturnType<typeof renderApp>['router']) => Promise<void> = async () => undefined) {
  signedIn([oratorio, { ...oratorio, id: 8, name: 'Passion' }])
  withLineUp([])
  server.use(http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 }), { once: true }))
  const { router, queryClient } = renderApp('/projects/7')
  await screen.findByRole('button', { name: 'Try again' })
  const answers: ((response: Response) => void)[] = []
  server.use(http.get('*/api/sections', () => new Promise<Response>((resolve) => answers.push(resolve))))
  await beforePress(router)
  await userEvent.click(retryInLineUp())
  await waitFor(() => expect(answers).toHaveLength(1))
  await waitFor(() => expect(queryClient.isFetching({ queryKey: ['/api/projects/7/line-up'] })).toBe(0))
  return {
    router,
    answerSections: async (response: Response) => {
      answers.forEach((answer) => answer(response))
      await waitFor(() => expect(queryClient.isFetching({ queryKey: ['/api/sections'] })).toBe(0))
    },
  }
}

async function focusBodyOf(project: string) {
  const heading = await screen.findByRole('heading', { level: 1, name: project })
  await waitFor(() => expect(document.activeElement).toBe(heading))
  act(() => heading.blur())
}

describe('actions of the section "Line-up" of a project without a gathering', () => {
  it('invite nobody and name no missing gathering', async () => {
    signedIn([spanned(1)])
    renderApp('/projects/7')
    await screen.findByText(/^No gatherings yet\./)
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (0)' })).closest('section')!
    expect([...section.querySelectorAll('a, button')].map((action) => [labelOf(action), action.getAttribute('data-variant')])).toEqual([['Set line-up', 'outline']])
    expect(screen.queryByText('Invite members')).toBeNull()
    expect(screen.queryByText('Create an upcoming gathering first.')).toBeNull()
  })
})

function recipients(count: number): LineUpMember[] {
  return lineUp(count).map((member) => Object.assign(member, { remindable: true }))
}

function remindCalls(members: LineUpMember[], status = 201) {
  const calls: unknown[] = []
  server.use(
    http.get('*/api/projects/7/line-up', () => HttpResponse.json(members)),
    http.post('*/api/projects/7/reminders', async ({ request }) => {
      calls.push(await request.json())
      return status === 201 ? HttpResponse.json({ count: members.filter((member) => member.remindable).length }, { status }) : new HttpResponse(null, { status })
    }),
  )
  return calls
}

function heldReminder(members: LineUpMember[]) {
  const answers: ((response: Response) => void)[] = []
  server.use(
    http.get('*/api/projects/7/line-up', () => HttpResponse.json(members)),
    http.post('*/api/projects/7/reminders', () => new Promise<Response>((resolve) => answers.push(resolve))),
  )
  return answers
}

async function clickOutsideDialog() {
  const overlay = document.querySelector('[data-slot="dialog-overlay"]')!
  await act(async () => {
    fireEvent.pointerDown(overlay)
    fireEvent.click(overlay)
  })
}

async function openReminder(name: string) {
  await userEvent.click(await screen.findByRole('button', { name }))
  return screen.findByRole('dialog', { name: 'Remind the line-up?' })
}

describe('action "Remind line-up" of a project', () => {
  it('stands before "Set line-up" with its count', async () => {
    signedIn([spanned(1)])
    withGatherings({ upcoming: [entry(20)], pastAndCancelled: [] })
    withLineUp([...recipients(11), ...lineUp(2).map((member) => Object.assign(member, { memberId: member.memberId + 50 }))])
    const { container } = renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (13)' })).closest('section')!
    const remind = await within(section).findByRole('button', { name: 'Remind line-up (11)' })
    expect(remind.getAttribute('data-variant')).toBe('outline')
    expect([...section.querySelectorAll('a, button')].slice(0, 2).map(labelOf)).toEqual(['Remind line-up (11)', 'Set line-up'])
    expect(await violations(container)).toEqual([])
    expect(deutsch('line-up-remind', { count: 11 })).toBe('Mitwirkende erinnern (11)')
  })

  it('is missing without a recipient', async () => {
    signedIn([spanned(1)])
    withGatherings({ upcoming: [entry(20)], pastAndCancelled: [] })
    withLineUp(lineUp(3))
    renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (3)' })).closest('section')!
    await within(section).findByRole('link', { name: 'Set line-up' })
    expect(within(section).queryByRole('button', { name: /Remind line-up/ })).toBeNull()
  })

  it('names one recipient and starts on "Back", so that Enter sends nothing', async () => {
    signedIn([spanned(1)])
    const calls = remindCalls([{ ...recipients(1)[0]!, firstName: 'Ben', lastName: 'Adler' }])
    renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (1)')
    expect(within(dialog).getByText('One member of the line-up receives a reminder by mail with a new link to the project. Their old link stops working then.')).toBeTruthy()
    expect(within(dialog).getByText('Ben Adler')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Send reminders' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Back' })))
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls).toEqual([])
    expect(deutsch('line-up-remind-title')).toBe('Mitwirkende erinnern?')
    expect(deutsch('line-up-remind-text', { count: 1 })).toBe('Ein Mitwirkender bekommt per Mail eine Erinnerung mit einem neuen Link zum Projekt. Sein alter Link funktioniert dann nicht mehr.')
    expect(deutsch('line-up-remind-text', { count: 11 })).toBe('11 Mitwirkende bekommen per Mail eine Erinnerung mit einem neuen Link zum Projekt. Ihr alter Link funktioniert dann nicht mehr.')
  })

  it('counts eleven recipients in its text', async () => {
    signedIn([spanned(1)])
    remindCalls(recipients(11))
    renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (11)')
    expect(within(dialog).getByText('11 members of the line-up receive a reminder by mail with a new link to the project. Their old link stops working then.')).toBeTruthy()
  })

  it('closes with Escape, "Back" and a click outside and returns the focus to its button', async () => {
    signedIn([spanned(1)])
    const calls = remindCalls(recipients(2))
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Remind line-up (2)' })
    const closings = [
      () => userEvent.keyboard('{Escape}'),
      () => userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Back' })),
      clickOutsideDialog,
    ]
    for (const close of closings) {
      await userEvent.click(trigger)
      await screen.findByRole('dialog')
      await close()
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await waitFor(() => expect(document.activeElement).toBe(trigger))
    }
    expect(calls).toEqual([])
  })

  it('names twelve recipients as text and puts thirteen behind "Show names"', async () => {
    signedIn([spanned(1)])
    remindCalls(recipients(12))
    renderApp('/projects/7')
    const twelve = await openReminder('Remind line-up (12)')
    expect(within(twelve).getByText(/^First0 Last00, .*, and First11 Last11$/)).toBeTruthy()
    expect(within(twelve).queryByRole('button', { name: 'Show names' })).toBeNull()
    cleanup()
    remindCalls(recipients(13))
    renderApp('/projects/7')
    const thirteen = await openReminder('Remind line-up (13)')
    expect(within(thirteen).queryByText(/First12 Last12/)).toBeNull()
    await userEvent.click(within(thirteen).getByRole('button', { name: 'Show names' }))
    expect(within(thirteen).getByText(/^First0 Last00, .*, and First12 Last12$/)).toBeTruthy()
  })

  it('keeps the dialog open with an error when the server fails', async () => {
    signedIn([spanned(1)])
    remindCalls(recipients(2), 500)
    renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (2)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    const alert = await within(dialog).findByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe('The server did not answer. Try again in a moment.'))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('returns the focus to "Send reminders" in the open dialog after a failed send', async () => {
    signedIn([spanned(1)])
    remindCalls(recipients(2), 500)
    renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (2)')
    const send = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Send reminders' })
    await pressWithFocusOnBody(send)
    expect(await within(dialog).findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBe(dialog)
    await waitFor(() => expect(isLocked(send)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(send))
  })

  it('says that the project no longer exists', async () => {
    signedIn([spanned(1)])
    remindCalls(recipients(2))
    server.use(http.post('*/api/projects/7/reminders', gone))
    renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (2)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    expect(await within(dialog).findByText('This project no longer exists.')).toBeTruthy()
  })

  it('names the current recipients after the answer to the reminder was lost', async () => {
    silenceProvokedErrors('fetch failed')
    signedIn([spanned(1)])
    let members = recipients(2)
    server.use(
      http.get('*/api/projects/7/line-up', () => HttpResponse.json(members)),
      http.post('*/api/projects/7/reminders', () => {
        members = recipients(3)
        return HttpResponse.error()
      }),
    )
    renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (2)')
    const send = within(dialog).getByRole('button', { name: 'Send reminders' })
    await userEvent.click(send)
    expect(await within(dialog).findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    expect(await within(dialog).findByText('First0 Last00, First1 Last01, and First2 Last02')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(send))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    const trigger = await screen.findByRole('button', { name: 'Remind line-up (3)' })
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('reads nothing again when the project no longer exists', async () => {
    signedIn([spanned(1)])
    let reads = 0
    server.use(
      http.get('*/api/projects/7/line-up', () => {
        reads += 1
        return HttpResponse.json(recipients(2))
      }),
      http.post('*/api/projects/7/reminders', gone),
    )
    renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (2)')
    const readsBefore = reads
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    expect(await within(dialog).findByText('This project no longer exists.')).toBeTruthy()
    expect(reads).toBe(readsBefore)
  })

  it('states the sent reminders in the language chosen afterwards', async () => {
    signedIn([spanned(1)])
    remindCalls(recipients(11))
    const { switchTo } = renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (11)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    await screen.findByText('11 reminders sent.')
    switchTo('de')
    expect(screen.getByText(deutsch('reminders-sent', { count: 11 }))).toBeTruthy()
  })

  it('puts the focus on the notice once the server accepts and keeps the button for members still without a response', async () => {
    signedIn([spanned(1)])
    const calls = remindCalls(recipients(11))
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Remind line-up (11)' })
    const dialog = await openReminder('Remind line-up (11)')
    const refocus = vi.spyOn(trigger, 'focus')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls).toEqual([{}])
    const notice = await screen.findByText('11 reminders sent.')
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
    expect(notice.closest('[data-slot="alert"]')!.hasAttribute('data-arrival-focus')).toBe(true)
    expect(refocus).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Remind line-up (11)' })).toBeTruthy()
  })

  it('stays open on Escape during the send and closes once the server accepts', async () => {
    signedIn([spanned(1)])
    const answer = heldReminder(recipients(2))
    renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (2)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    await waitFor(() => expect(answer).toHaveLength(1))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBe(dialog)
    answer[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const notice = await screen.findByText('2 reminders sent.')
    await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
  })

  it('locks "Back" and "Send reminders" during the send and stays open on "Back" and a click outside', async () => {
    signedIn([spanned(1)])
    const answer = heldReminder(recipients(2))
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Remind line-up (2)' })
    const dialog = await openReminder('Remind line-up (2)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    await waitFor(() => expect(answer).toHaveLength(1))
    const back = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Back' })
    expect(back.disabled).toBe(true)
    expect(isLocked(within(dialog).getByRole('button', { name: 'Send reminders' }))).toBe(true)
    expect(isLocked(trigger)).toBe(false)
    await userEvent.click(back, { pointerEventsCheck: 0 })
    await clickOutsideDialog()
    expect(screen.getByRole('dialog')).toBe(dialog)
    answer[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    await screen.findByText('2 reminders sent.')
  })

  it('shows a failed send after Escape during the send and closes on "Back" then', async () => {
    signedIn([spanned(1)])
    const answer = heldReminder(recipients(2))
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Remind line-up (2)' })
    const dialog = await openReminder('Remind line-up (2)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    await waitFor(() => expect(answer).toHaveLength(1))
    await userEvent.keyboard('{Escape}')
    answer[0]!(new HttpResponse(null, { status: 500 }))
    const alert = await within(dialog).findByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe('The server did not answer. Try again in a moment.'))
    expect(screen.getByRole('dialog')).toBe(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it.each([
    ['succeeds', () => HttpResponse.json({ count: 2 }, { status: 201 })],
    ['fails', () => new HttpResponse(null, { status: 500 })],
  ])('reminds nobody a second time when the organizer leaves the page and comes back before the send %s', async (_, answer) => {
    signedIn([spanned(1), { ...spanned(1), id: 8, name: 'Requiem' }])
    const members = [...recipients(2), ...lineUp(1).map((member) => Object.assign(member, { memberId: 250, notifiable: true }))]
    const answers = heldReminder(members)
    server.use(http.get('*/api/projects/8/line-up', () => HttpResponse.json(members)))
    const { router } = renderApp('/projects/7')
    await userEvent.click(within(await openReminder('Remind line-up (2)')).getByRole('button', { name: 'Send reminders' }))
    await waitFor(() => expect(answers).toHaveLength(1))
    await act(() => router.navigate({ to: '/projects/$projectId', params: { projectId: '8' } }))
    await screen.findByRole('heading', { level: 1, name: 'Requiem' })
    expect(isLocked(await screen.findByRole('button', { name: 'Remind line-up (2)' }))).toBe(false)
    act(() => router.history.back())
    await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })
    const button = await screen.findByRole('button', { name: 'Remind line-up (2)' })
    expect(isLocked(button)).toBe(true)
    await userEvent.click(button)
    expect(screen.queryByRole('dialog')).toBeNull()
    const notification = await openNotification(1)
    await userEvent.click(within(notification).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    answers[0]!(answer())
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Remind line-up (2)' }))).toBe(false))
    expect(answers).toHaveLength(1)
    const dialog = await openReminder('Remind line-up (2)')
    expect(within(dialog).getByRole('alert').textContent).toBe('')
  })

  it('counts the recipients of the line-up on the button and in the dialog and the answer of the server in the notice', async () => {
    signedIn([spanned(1)])
    server.use(getListAskedMockHandler(askedMembers(1, () => ({ firstName: 'Mia', lastName: 'Zander' }))))
    const [ben, clara, dora] = lineUp(3)
    const calls: unknown[] = []
    server.use(
      http.get('*/api/projects/7/line-up', () =>
        HttpResponse.json([
          { ...ben!, firstName: 'Ben', lastName: 'Adler', remindable: true, counts: standing(0, 0, 0, 1) },
          { ...clara!, firstName: 'Clara', lastName: 'Grün', remindable: true, counts: standing(0, 0, 0, 1) },
          { ...dora!, firstName: 'Dora', lastName: 'Weiss', active: false, counts: standing(0, 0, 0, 1) },
        ]),
      ),
      http.post('*/api/projects/7/reminders', async ({ request }) => {
        calls.push(await request.json())
        return HttpResponse.json({ count: 3 }, { status: 201 })
      }),
    )
    renderApp('/projects/7')
    const dialog = await openReminder('Remind line-up (2)')
    expect(within(dialog).getByText('Ben Adler and Clara Grün')).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send reminders' }))
    expect(await screen.findByText('3 reminders sent.')).toBeTruthy()
    expect(calls).toHaveLength(1)
  })
})

function notifiableMembers(count: number): LineUpMember[] {
  return lineUp(count).map((member) => Object.assign(member, { notifiable: true }))
}

function notificationCalls(members: LineUpMember[], answer: () => Response | Promise<Response>) {
  const calls: unknown[] = []
  server.use(
    http.get('*/api/projects/7/line-up', () => HttpResponse.json(calls.length === 0 ? members : members.map((member) => ({ ...member, notifiable: false, remindable: true })))),
    http.post('*/api/projects/7/notifications', async ({ request }) => {
      const body = await request.json()
      const response = await answer()
      if (response.ok) calls.push(body)
      return response
    }),
  )
  return calls
}

const accepted = (count: number) => () => HttpResponse.json({ count }, { status: 201 })

async function openNotification(count: number) {
  await userEvent.click(await screen.findByRole('button', { name: `Notify line-up (${count})` }))
  return screen.findByRole('dialog', { name: 'Notify the line-up?' })
}

describe('action "Notify line-up" of a project', () => {
  it('stands before "Remind line-up" and is no primary button like them', async () => {
    signedIn([spanned(1)])
    withGatherings({ upcoming: [entry(20)], pastAndCancelled: [] })
    withLineUp([...notifiableMembers(3), ...recipients(2).map((member) => Object.assign(member, { memberId: member.memberId + 50 }))])
    const { container } = renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Line-up (5)' })).closest('section')!
    await within(section).findByRole('button', { name: 'Notify line-up (3)' })
    const actions = [...section.querySelectorAll('a, button')].slice(0, 3)
    expect(actions.map(labelOf)).toEqual(['Notify line-up (3)', 'Remind line-up (2)', 'Set line-up'])
    expect(actions.filter((action) => action.getAttribute('data-variant') !== 'outline').map(labelOf)).toEqual([])
    expect(await violations(container)).toEqual([])
    expect(deutsch('notify-members', { count: 11 })).toBe('Mitwirkende benachrichtigen (11)')
  })

  it('is missing without a recipient', async () => {
    signedIn([spanned(1)])
    withLineUp(recipients(3))
    renderApp('/projects/7')
    await screen.findByRole('button', { name: 'Remind line-up (3)' })
    expect(screen.queryByRole('button', { name: /^Notify line-up/ })).toBeNull()
  })

  it('stays enabled while the only gathering has begun and names one recipient', async () => {
    signedIn([spanned(1)])
    const begun = entry(20)
    withGatherings({ upcoming: [{ ...begun, gathering: { ...begun.gathering, begun: true } }], pastAndCancelled: [] })
    withLineUp(notifiableMembers(1))
    renderApp('/projects/7')
    const dialog = await openNotification(1)
    expect(within(dialog).getByText('One member of the line-up receives one invitation to the whole project Weihnachtsoratorium by mail.')).toBeTruthy()
    expect(within(dialog).getByText('First0 Last00')).toBeTruthy()
  })

  it('names the project and its recipients in the dialog', async () => {
    signedIn([spanned(1)])
    const [ben, clara] = notifiableMembers(2)
    withLineUp([{ ...ben!, firstName: 'Ben', lastName: 'Adler' }, { ...clara!, firstName: 'Clara', lastName: 'Grün' }])
    renderApp('/projects/7')
    const dialog = await openNotification(2)
    expect(within(dialog).getByText('2 members of the line-up each receive one invitation to the whole project Weihnachtsoratorium by mail.')).toBeTruthy()
    expect(within(dialog).getByText('Ben Adler and Clara Grün')).toBeTruthy()
    expect(within(dialog).getAllByRole('button').map(labelOf)).toEqual(['Back', 'Notify'])
    expect(deutsch('line-up-notify-text', { count: 1, name: 'Weihnachtsoratorium' })).toBe('Einer der Mitwirkenden bekommt per Mail eine Einladung zum ganzen Projekt Weihnachtsoratorium.')
    expect(deutsch('line-up-notify-text', { count: 2, name: 'Weihnachtsoratorium' })).toBe('2 Mitwirkende bekommen per Mail je eine Einladung zum ganzen Projekt Weihnachtsoratorium.')
  })

  it('says that the old link ends when one of the recipients has a working link', async () => {
    signedIn([spanned(1)])
    const [first, second] = notifiableMembers(2)
    withLineUp([first!, { ...second!, linkActive: true }])
    renderApp('/projects/7')
    const dialog = await openNotification(2)
    expect(
      within(dialog).getByText('2 members of the line-up each receive one invitation to the whole project Weihnachtsoratorium by mail. Whoever has a link already can no longer use it then.'),
    ).toBeTruthy()
    expect(deutsch('line-up-notify-link')).toBe('Wer schon einen Link hat, kann ihn dann nicht mehr nutzen.')
  })

  it('sends nothing on Enter, Escape and a click outside and returns the focus to its button', async () => {
    signedIn([spanned(1)])
    const calls = notificationCalls(notifiableMembers(2), accepted(2))
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (2)' })
    for (const close of [() => userEvent.keyboard('{Enter}'), () => userEvent.keyboard('{Escape}'), clickOutsideDialog]) {
      const dialog = await openNotification(2)
      await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Back' })))
      await close()
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await waitFor(() => expect(document.activeElement).toBe(trigger))
    }
    expect(calls).toEqual([])
  })

  it('stays open and locked on Escape during the send', async () => {
    signedIn([spanned(1)])
    const answers: ((response: Response) => void)[] = []
    notificationCalls(notifiableMembers(2), () => new Promise<Response>((resolve) => answers.push(resolve)))
    renderApp('/projects/7')
    const dialog = await openNotification(2)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    await waitFor(() => expect(answers).toHaveLength(1))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Back' }).disabled).toBe(true)
    expect(isLocked(within(dialog).getByRole('button', { name: 'Notify' }))).toBe(true)
    answers[0]!(accepted(2)())
    expect(await screen.findByText('2 members of the line-up notified.')).toBeTruthy()
  })

  it('keeps the dialog open after a failed send with the error and the focus on "Notify"', async () => {
    signedIn([spanned(1)])
    notificationCalls(notifiableMembers(2), serverFailure)
    renderApp('/projects/7')
    const dialog = await openNotification(2)
    const notify = within(dialog).getByRole('button', { name: 'Notify' })
    await pressWithFocusOnBody(notify)
    const alert = await within(dialog).findByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe(failedText))
    expect(screen.getByRole('dialog')).toBe(dialog)
    await waitFor(() => expect(isLocked(notify)).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(notify))
  })

  it('leaves only "Back" and then focuses the main heading when a lost answer leaves no recipient', async () => {
    silenceProvokedErrors('fetch failed')
    signedIn([spanned(1)])
    let members = notifiableMembers(11)
    server.use(
      http.get('*/api/projects/7/line-up', () => HttpResponse.json(members)),
      http.post('*/api/projects/7/notifications', () => {
        members = recipients(11)
        return HttpResponse.error()
      }),
    )
    renderApp('/projects/7')
    const dialog = await openNotification(11)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    expect(await within(dialog).findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    const back = within(dialog).getByRole('button', { name: 'Back' })
    await waitFor(() => expect(within(dialog).getAllByRole('button')).toEqual([back]))
    expect(dialog.textContent).toBe('Notify the line-up?The server did not answer. Try again in a moment.Back')
    await waitFor(() => expect(document.activeElement).toBe(back))
    expect(screen.queryByRole('button', { name: /^Notify line-up/, hidden: true })).toBeNull()
    await userEvent.click(back)
    await waitFor(() => expect(focusedHeading()).toBe('H1 Weihnachtsoratorium'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Remind line-up (11)' })).toBeTruthy()
  })

  it('shows the failure and lets the dialog close while the read of the line-up gets no answer', async () => {
    signedIn([spanned(1)])
    let failed = false
    server.use(
      http.get('*/api/projects/7/line-up', () => (failed ? new Promise<Response>(() => {}) : HttpResponse.json(notifiableMembers(2)))),
      http.post('*/api/projects/7/notifications', () => {
        failed = true
        return serverFailure()
      }),
    )
    renderApp('/projects/7')
    const dialog = await openNotification(2)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    expect(await within(dialog).findByText(failedText)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('keeps the question when a read finds nobody left before and during the send', async () => {
    signedIn([spanned(1)])
    let members = notifiableMembers(2)
    const answers: ((response: Response) => void)[] = []
    server.use(
      http.get('*/api/projects/7/line-up', () => HttpResponse.json(members)),
      http.post('*/api/projects/7/notifications', () => new Promise<Response>((resolve) => answers.push(resolve))),
    )
    const { queryClient } = renderApp('/projects/7')
    const dialog = await openNotification(2)
    const question = dialog.textContent
    members = recipients(2)
    await act(() => queryClient.invalidateQueries())
    await screen.findByRole('button', { name: 'Remind line-up (2)', hidden: true })
    expect(dialog.textContent).toBe(question)
    const notify = within(dialog).getByRole('button', { name: 'Notify' })
    await userEvent.click(notify)
    await waitFor(() => expect(answers).toHaveLength(1))
    expect(isLocked(notify)).toBe(true)
    expect(within(dialog).getByText('First0 Last00 and First1 Last01')).toBeTruthy()
    answers[0]!(accepted(0)())
    expect(await screen.findByText('Nobody left to notify.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the names and the count of the last read that found somebody', async () => {
    signedIn([spanned(1)])
    let members = notifiableMembers(3)
    server.use(http.get('*/api/projects/7/line-up', () => HttpResponse.json(members)))
    const { queryClient } = renderApp('/projects/7')
    const dialog = await openNotification(3)
    members = notifiableMembers(2)
    await act(() => queryClient.invalidateQueries())
    expect(await within(dialog).findByText('First0 Last00 and First1 Last01')).toBeTruthy()
    expect(within(dialog).getByText('2 members of the line-up each receive one invitation to the whole project Weihnachtsoratorium by mail.')).toBeTruthy()
    const question = dialog.textContent
    members = recipients(2)
    await act(() => queryClient.invalidateQueries())
    await screen.findByRole('button', { name: 'Remind line-up (2)', hidden: true })
    expect(dialog.textContent).toBe(question)
  })

  it('puts the focus on the notice and offers the reminder in its place', async () => {
    signedIn([spanned(1)])
    const calls = notificationCalls(notifiableMembers(11), accepted(11))
    renderApp('/projects/7')
    const dialog = await openNotification(11)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    const notice = (await screen.findByText('11 members of the line-up notified.')).closest('[data-slot="alert"]')
    await waitFor(() => expect(document.activeElement).toBe(notice))
    expect(calls).toEqual([{}])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Notify line-up/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Remind line-up (11)' })).toBeTruthy()
  })

  it('says that nobody was left when another organizer notified the line-up first', async () => {
    signedIn([spanned(1)])
    notificationCalls(notifiableMembers(2), accepted(0))
    renderApp('/projects/7')
    const dialog = await openNotification(2)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    expect(await screen.findByText('Nobody left to notify.')).toBeTruthy()
    expect(deutsch('notify-sent', { count: 0 })).toBe('Niemand mehr zu benachrichtigen.')
  })

  it('shows the notice once the button is gone while the gatherings of the project still load', async () => {
    signedIn([spanned(1)])
    const calls = notificationCalls(notifiableMembers(2), accepted(2))
    const heldReads: ((response: Response) => void)[] = []
    const gatherings = { upcoming: [], pastAndCancelled: [] }
    server.use(
      http.get('*/api/projects/7/gatherings', () => (calls.length === 0 ? HttpResponse.json(gatherings) : new Promise<Response>((resolve) => heldReads.push(resolve)))),
    )
    renderApp('/projects/7')
    const dialog = await openNotification(2)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Notify line-up/, hidden: true })).toBeNull())
    const notice = screen.queryByText('2 members of the line-up notified.')?.closest('[data-slot="alert"]')
    expect(notice).toBeTruthy()
    expect(document.activeElement).toBe(notice)
    expect(heldReads).toHaveLength(1)
    heldReads.forEach((answer) => answer(HttpResponse.json(gatherings)))
  })

  it('shows the notified members at a gathering whose first read of the line-up started before the send', async () => {
    signedIn([spanned(1)])
    const answers: ((response: Response) => void)[] = []
    notificationCalls(notifiableMembers(2), () => new Promise((resolve) => answers.push(resolve)))
    const ben: GatheringLineUpMember = { invitationId: 42, memberId: 2, firstName: 'Ben', lastName: 'Adler', sectionId: null, active: true, status: 'pending', notified: false, takenOut: false }
    const reads: ((response: Response) => void)[] = []
    server.use(
      getGetGatheringMockHandler(rehearsal),
      http.get('*/api/gatherings/31/line-up', () =>
        reads.length > 0 ? HttpResponse.json([{ ...ben, notified: true }]) : new Promise<Response>((resolve) => reads.push(resolve)),
      ),
    )
    const { router, queryClient } = renderApp('/projects/7')
    const dialog = await openNotification(2)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    await waitFor(() => expect(answers).toHaveLength(1))
    act(() => void router.navigate({ to: '/gatherings/$gatheringId/line-up', params: { gatheringId: '31' } }))
    await waitFor(() => expect(reads).toHaveLength(1))
    answers[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    await waitFor(() => expect(queryClient.getQueryData(getListLineUpQueryKey(7))).toMatchObject({ data: [{ notifiable: false }, { notifiable: false }] }))
    reads[0]!(HttpResponse.json([ben]))
    await screen.findByRole('heading', { level: 1, name: 'Line-up at Probe' })
    expect(screen.getByRole('checkbox', { name: /Ben Adler/ }).closest('li')!.textContent).not.toContain('not notified yet')
  })
})

const sessionExpired = () => new HttpResponse(null, { status: 401 })

function holdReadAfterFailedSend(mails: 'notifications' | 'reminders', members: LineUpMember[], failure: () => Response = serverFailure) {
  const heldReads: ((response: Response) => void)[] = []
  let failed = false
  server.use(
    http.get('*/api/projects/7/line-up', () => (failed ? new Promise<Response>((resolve) => heldReads.push(resolve)) : HttpResponse.json(members))),
    http.post(`*/api/projects/7/${mails}`, () => {
      failed = true
      return failure()
    }),
  )
  return async () => {
    await waitFor(() => expect(heldReads).toHaveLength(1))
    heldReads[0]!(HttpResponse.json(lineUp(members.length)))
  }
}

async function failSend(dialog: HTMLElement, send: string) {
  await userEvent.click(within(dialog).getByRole('button', { name: send }))
  await waitFor(() => expect(within(dialog).getByRole('alert').textContent).not.toBe(''))
}

async function pressBack(dialog: HTMLElement, trigger: HTMLElement) {
  await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
  await waitFor(() => expect(document.activeElement).toBe(trigger))
}

describe('focus when a button that mails the line-up of a project leaves the page', () => {
  it('moves from "Notify line-up" to the main heading', async () => {
    silenceProvokedErrors('fetch failed')
    signedIn([spanned(1)])
    const findNobodyLeft = holdReadAfterFailedSend('notifications', notifiableMembers(2), () => HttpResponse.error())
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (2)' })
    const dialog = await openNotification(2)
    await failSend(dialog, 'Notify')
    await pressBack(dialog, trigger)
    await findNobodyLeft()
    await waitFor(() => expect(trigger.isConnected).toBe(false))
    expect(focusedHeading()).toBe('H1 Weihnachtsoratorium')
  })

  it('moves from "Remind line-up" to the main heading', async () => {
    signedIn([spanned(1)])
    const findNobodyLeft = holdReadAfterFailedSend('reminders', recipients(2))
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Remind line-up (2)' })
    const dialog = await openReminder('Remind line-up (2)')
    await failSend(dialog, 'Send reminders')
    await pressBack(dialog, trigger)
    await findNobodyLeft()
    await waitFor(() => expect(trigger.isConnected).toBe(false))
    expect(focusedHeading()).toBe('H1 Weihnachtsoratorium')
  })

  it('leaves the page where the organizer scrolled to', async () => {
    signedIn([spanned(1)])
    const findNobodyLeft = holdReadAfterFailedSend('notifications', notifiableMembers(2))
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (2)' })
    const dialog = await openNotification(2)
    await failSend(dialog, 'Notify')
    await pressBack(dialog, trigger)
    const focus = vi.spyOn(screen.getByRole('heading', { level: 1 }), 'focus')
    await findNobodyLeft()
    await waitFor(() => expect(trigger.isConnected).toBe(false))
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
  })

  it('stays on the mail address of the sign-in page when the session ended during the send', async () => {
    signedIn([spanned(1)])
    notificationCalls(notifiableMembers(2), sessionExpired)
    renderApp('/projects/7')
    const dialog = await openNotification(2)
    const dialogGaveFocusBack = vi.fn<() => void>()
    dialog.addEventListener('focusScope.autoFocusOnUnmount', dialogGaveFocusBack)
    server.use(http.get('*/api/session', sessionExpired))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Notify' }))
    const mail = await screen.findByRole('textbox', { name: 'Mail address' })
    await waitFor(() => expect(dialogGaveFocusBack).toHaveBeenCalledOnce())
    await waitFor(() => expect(document.activeElement).toBe(mail))
  })

  it('stays on the link that edits the project', async () => {
    signedIn([spanned(1)])
    const findNobodyLeft = holdReadAfterFailedSend('notifications', notifiableMembers(2))
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (2)' })
    const dialog = await openNotification(2)
    await failSend(dialog, 'Notify')
    await pressBack(dialog, trigger)
    const edit = screen.getByRole('link', { name: /^Edit/ })
    act(() => edit.focus())
    await findNobodyLeft()
    await waitFor(() => expect(trigger.isConnected).toBe(false))
    expect(document.activeElement).toBe(edit)
  })

  it('moves to the main heading when the read returns while the dialog still closes', async () => {
    signedIn([spanned(1)])
    const findNobodyLeft = holdReadAfterFailedSend('notifications', notifiableMembers(2))
    renderApp('/projects/7')
    const trigger = await screen.findByRole('button', { name: 'Notify line-up (2)' })
    const focus = vi.spyOn(screen.getByRole('heading', { level: 1 }), 'focus')
    const dialog = await openNotification(2)
    await failSend(dialog, 'Notify')
    const style = document.head.appendChild(document.createElement('style'))
    onTestFinished(() => style.remove())
    style.textContent = '[data-state="closed"] { animation-name: closing }'
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    expect(dialog.isConnected).toBe(true)
    expect(dialog.getAttribute('data-state')).toBe('closed')
    await findNobodyLeft()
    await waitFor(() => expect(dialog.isConnected).toBe(false))
    expect(trigger.isConnected).toBe(false)
    await waitFor(() => expect(focusedHeading()).toBe('H1 Weihnachtsoratorium'))
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
  })
})

/** `count` asked members, numbered by last name, as the server lists them. */
function askedMembers(count: number, changes: (index: number) => Partial<AskedMember> = () => ({})): AskedMember[] {
  return Array.from({ length: count }, (_, index) => ({
    memberId: 300 + index,
    firstName: `Asked${index}`,
    lastName: `Member${String(index).padStart(2, '0')}`,
    active: true,
    declineCount: 0,
    mail: 'sent' as const,
    ...changes(index),
  }))
}

function askedTrigger(count: number) {
  return screen.findByRole('button', { name: `Asked (${count})` })
}

async function oneAlertInLineUp(queryClient: QueryClient, keys: string[]) {
  await waitFor(() => expect(keys.filter((key) => hasFailed(queryClient.getQueryState([key]) ?? { status: 'pending', data: undefined }))).toEqual(keys))
  await waitFor(() => expect(screen.getAllByText('The server did not answer. Try again in a moment.')).toHaveLength(1))
  expect(screen.getByText('The server did not answer. Try again in a moment.').closest('section')?.getAttribute('aria-labelledby')).toBe('line-up-heading')
  expect(screen.getAllByRole('button', { name: 'Try again' })).toHaveLength(1)
  expect(screen.queryByRole('heading', { name: /^Asked/ })).toBeNull()
  return screen.getByText('The server did not answer. Try again in a moment.')
}

describe('section "Asked" of a project', () => {
  it('leaves out the section without an asked member', async () => {
    signedIn()
    renderApp('/projects/7')
    await screen.findByRole('heading', { level: 2, name: 'Line-up (0)' })
    expect(screen.queryByRole('button', { name: /^Asked/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Invite again' })).toBeNull()
  })

  it('opens with one asked member while the line-up is empty', async () => {
    signedIn()
    withGatherings({ upcoming: [entry(20)], pastAndCancelled: [] })
    server.use(getListAskedMockHandler(askedMembers(1)))
    const { container } = renderApp('/projects/7')
    const trigger = await askedTrigger(1)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(trigger.getAttribute('aria-controls')!)).toBeTruthy()
    const section = trigger.closest('section')!
    expect(screen.getByRole('heading', { level: 2, name: 'Line-up (0)' }).compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(section).getByText('Asked members receive no reminder.')).toBeTruthy()
    expect((await within(section).findByRole('button', { name: 'Invite again' })).getAttribute('data-variant')).toBe('outline')
    expect(within(section).getByRole('link', { name: 'Asked0 Member00' }).getAttribute('href')).toBe('/projects/7/members/300')
    expect(await violations(container)).toEqual([])
    expect(deutsch('asked-title', { count: 18 })).toBe('Angefragt (18)')
    expect(deutsch('asked-no-reminder')).toBe('Angefragte bekommen keine Erinnerung.')
    expect(deutsch('asked-invite-again')).toBe('Erneut einladen')
  })

  it('folds 18 asked members beside a line-up and shows them on a press', async () => {
    signedIn()
    withGatherings({ upcoming: [entry(20)], pastAndCancelled: [] })
    withLineUp(lineUp(5))
    server.use(getListAskedMockHandler(askedMembers(18)))
    renderApp('/projects/7')
    const trigger = await askedTrigger(18)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('Asked members receive no reminder.')).toBeNull()
    await userEvent.click(trigger)
    const section = trigger.closest('section')!
    expect(within(section).getByText('Asked members receive no reminder.')).toBeTruthy()
    expect(await within(section).findByRole('button', { name: 'Invite again' })).toBeTruthy()
    expect(within(section).getAllByRole('listitem')).toHaveLength(18)
  })

  it('lists sixty asked members in one list without groups', async () => {
    signedIn()
    server.use(getListAskedMockHandler(askedMembers(60)))
    renderApp('/projects/7')
    const section = (await askedTrigger(60)).closest('section')!
    expect(within(section).getAllByRole('list')).toHaveLength(1)
    expect(within(section).getAllByRole('listitem')).toHaveLength(60)
    expect(within(section).queryAllByRole('heading', { level: 3 })).toEqual([])
  })

  it('names declines, an inactive member and a failed mail in the order of the server', async () => {
    signedIn()
    server.use(
      getListAskedMockHandler([
        { memberId: 2, firstName: 'Ben', lastName: 'Adler', active: true, declineCount: 0, mail: 'sent' },
        { memberId: 3, firstName: 'Clara', lastName: 'Grün', active: true, declineCount: 1, mail: 'failed' },
        { memberId: 5, firstName: 'Tom', lastName: 'Ritter', active: false, declineCount: 0, mail: 'sent' },
        { memberId: 4, firstName: 'Mia', lastName: 'Zander', active: true, declineCount: 2, mail: 'waiting' },
      ]),
    )
    renderApp('/projects/7')
    const section = (await askedTrigger(4)).closest('section')!
    expect(within(section).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Ben Adler',
      'Clara Grün declines 1 gatheringmail failed',
      'Tom Ritter Inactive',
      'Mia Zander declines 2 gatherings',
    ])
    expect(within(section).getAllByRole('listitem')[1]!.querySelector('svg.text-warning')).toBeTruthy()
    expect(deutsch('asked-declines', { count: 1 })).toBe('sagt 1 Treffen ab')
    expect(deutsch('asked-declines', { count: 2 })).toBe('sagt 2 Treffen ab')
  })

  it('offers no "Invite again" while no gathering takes responses', async () => {
    signedIn()
    withGatherings({ upcoming: [entry(20, { deadlinePassed: true })], pastAndCancelled: [] })
    server.use(getListAskedMockHandler(askedMembers(1)))
    renderApp('/projects/7')
    const section = (await askedTrigger(1)).closest('section')!
    await waitFor(() => expect(within(section).getByText('Asked0 Member00')).toBeTruthy())
    expect(within(section).getByText('Asked members receive no reminder.')).toBeTruthy()
    expect(within(section).queryByRole('button', { name: 'Invite again' })).toBeNull()
  })

  it('offers no "Invite again" while every asked member is inactive', async () => {
    signedIn()
    withGatherings({ upcoming: [entry(20)], pastAndCancelled: [] })
    server.use(getListAskedMockHandler(askedMembers(1, () => ({ active: false }))))
    renderApp('/projects/7')
    const section = (await askedTrigger(1)).closest('section')!
    await screen.findByText('Probe 20')
    await waitFor(() => expect(within(section).getByText('Asked0 Member00')).toBeTruthy())
    expect(within(section).queryByRole('button', { name: 'Invite again' })).toBeNull()
  })

  it('names a failed load of the asked members under the heading "Asked" and loads them again', async () => {
    signedIn()
    let failing = true
    server.use(http.get('*/api/projects/7/asked', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(askedMembers(1)))))
    renderApp('/projects/7')
    const heading = await screen.findByRole('heading', { level: 2, name: 'Asked' })
    const section = heading.closest('section')!
    expect(heading.compareDocumentPosition(within(section).getByText('The server did not answer. Try again in a moment.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    failing = false
    await userEvent.click(within(section).getByRole('button', { name: 'Try again' }))
    expect(await askedTrigger(1)).toBeTruthy()
    expect(await screen.findByText('Asked0 Member00')).toBeTruthy()
    expect(deutsch('asked-heading')).toBe('Angefragt')
  })

  it('shows one alert in the section "Line-up" while the asked members and the line-up fail and loads both again', async () => {
    signedIn()
    let failing = true
    server.use(
      http.get('*/api/projects/7/asked', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(askedMembers(1)))),
      http.get('*/api/projects/7/line-up', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([]))),
    )
    const { queryClient } = renderApp('/projects/7')
    expect(await oneAlertInLineUp(queryClient, ['/api/projects/7/asked', '/api/projects/7/line-up'])).toBeTruthy()
    failing = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Line-up (0)' })).toBeTruthy()
    expect((await askedTrigger(1)).getAttribute('aria-expanded')).toBe('true')
  })

  it('shows one alert in the section "Line-up" while the asked members and the sections fail', async () => {
    signedIn()
    server.use(http.get('*/api/projects/7/asked', () => new HttpResponse(null, { status: 500 })), http.get('*/api/sections', () => new HttpResponse(null, { status: 500 })))
    const { queryClient } = renderApp('/projects/7')
    expect(await oneAlertInLineUp(queryClient, ['/api/projects/7/asked', '/api/sections'])).toBeTruthy()
  })

  it('shows nothing of the asked members while the sections load and one alert once they fail', async () => {
    signedIn()
    let release!: () => void
    const released = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.get('*/api/projects/7/asked', () => new HttpResponse(null, { status: 500 })),
      http.get('*/api/sections', async () => {
        await released
        return new HttpResponse(null, { status: 500 })
      }),
    )
    const { queryClient } = renderApp('/projects/7')
    await waitFor(() => expect(hasFailed(queryClient.getQueryState(['/api/projects/7/asked']) ?? { status: 'pending', data: undefined })).toBe(true))
    await waitFor(() => expect(queryClient.getQueryState(['/api/projects/7/line-up'])?.status).toBe('success'))
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(screen.queryByRole('heading', { name: /^Asked/ })).toBeNull()
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
    release()
    expect(await oneAlertInLineUp(queryClient, ['/api/projects/7/asked', '/api/sections'])).toBeTruthy()
  })

  it('shows the line-up and the open asked members after "Try again" once the asked members and the sections failed', async () => {
    signedIn()
    let failing = true
    server.use(
      http.get('*/api/projects/7/asked', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(askedMembers(1)))),
      http.get('*/api/sections', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([]))),
    )
    const { queryClient } = renderApp('/projects/7')
    expect(await oneAlertInLineUp(queryClient, ['/api/projects/7/asked', '/api/sections'])).toBeTruthy()
    failing = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(async () => expect((await askedTrigger(1)).getAttribute('aria-expanded')).toBe('true'))
    const section = screen.getByRole('heading', { level: 2, name: 'Line-up (0)' }).closest('section')
    expect(section && within(section).queryByText('The server did not answer. Try again in a moment.')).toBeNull()
    expect(screen.queryByText('The server did not answer. Try again in a moment.')).toBeNull()
  })

  it('keeps the asked members folded while a cached empty line-up loads again with a member', async () => {
    signedIn()
    let release!: () => void
    const released = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      getListAskedMockHandler(askedMembers(1)),
      http.get('*/api/projects/7/line-up', async () => {
        await released
        return HttpResponse.json(lineUp(1))
      }),
    )
    const { router, queryClient } = renderApp('/gatherings')
    await screen.findByRole('heading', { level: 1 })
    queryClient.setQueryData(['/api/projects/7/line-up'], { status: 200, data: [], headers: new Headers() }, { updatedAt: 0 })
    await router.navigate({ to: '/projects/$projectId', params: { projectId: '7' } })
    expect((await askedTrigger(1)).getAttribute('aria-expanded')).toBe('false')
    await waitFor(() => expect(queryClient.getQueryState(['/api/projects/7/line-up'])?.fetchStatus).toBe('fetching'))
    expect((await askedTrigger(1)).getAttribute('aria-expanded')).toBe('false')
    release()
    await screen.findByRole('heading', { level: 2, name: 'Line-up (1)' })
    expect((await askedTrigger(1)).getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps the asked members open when the line-up gains a member', async () => {
    signedIn()
    let members: LineUpMember[] = []
    server.use(getListAskedMockHandler(askedMembers(1)), http.get('*/api/projects/7/line-up', () => HttpResponse.json(members)))
    const { queryClient } = renderApp('/projects/7')
    const trigger = await askedTrigger(1)
    await waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('true'))
    members = lineUp(1)
    await act(() => queryClient.refetchQueries({ queryKey: ['/api/projects/7/line-up'] }))
    await screen.findByRole('heading', { level: 2, name: 'Line-up (1)' })
    expect((await askedTrigger(1)).getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps the asked members folded when only the line-up fails to load', async () => {
    signedIn()
    withGatherings({ upcoming: [entry(20)], pastAndCancelled: [] })
    server.use(getListAskedMockHandler(askedMembers(18)), http.get('*/api/projects/7/line-up', () => new HttpResponse(null, { status: 500 })))
    renderApp('/projects/7')
    const trigger = await askedTrigger(18)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(trigger)
    const section = trigger.closest('section')!
    expect(within(section).getAllByRole('listitem')).toHaveLength(18)
    expect(within(section).getByText('Asked17 Member17')).toBeTruthy()
    expect(await within(section).findByRole('button', { name: 'Invite again' })).toBeTruthy()
  })

  it('opens the asked members once "Try again" brings an empty line-up', async () => {
    signedIn()
    let failing = true
    server.use(getListAskedMockHandler(askedMembers(1)), http.get('*/api/projects/7/line-up', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([]))))
    renderApp('/projects/7')
    const trigger = await askedTrigger(1)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    failing = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByRole('heading', { level: 2, name: 'Line-up (0)' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps the choice by hand when "Try again" brings an empty line-up', async () => {
    signedIn()
    let failing = true
    server.use(getListAskedMockHandler(askedMembers(1)), http.get('*/api/projects/7/line-up', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([]))))
    renderApp('/projects/7')
    const trigger = await askedTrigger(1)
    await userEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    await userEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    failing = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByRole('heading', { level: 2, name: 'Line-up (0)' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('wraps a name of 100 characters inside its row', async () => {
    signedIn()
    server.use(getListAskedMockHandler(askedMembers(1, () => ({ lastName: 'L'.repeat(100) }))))
    renderApp('/projects/7')
    const section = (await askedTrigger(1)).closest('section')!
    const item = within(section).getByRole('listitem')
    expect(item.textContent).toContain('L'.repeat(100))
    expect(item.className).toContain('min-w-0')
    expect(item.className).toContain('wrap-anywhere')
  })
})

function shortlisted(count: number, sectionOf: (index: number) => number | null = () => null): ShortlistedMember[] {
  return Array.from({ length: count }, (_, index) => ({
    memberId: 400 + index,
    firstName: `Noted${index}`,
    lastName: `Member${String(index).padStart(2, '0')}`,
    sectionId: sectionOf(index),
    active: true,
    takenOffEverywhere: false,
  }))
}

function namesBelow(group: HTMLElement) {
  return within(group.nextElementSibling as HTMLElement).getAllByRole('listitem').map((item) => item.textContent)
}

async function shortlistSection(count: number) {
  return (await screen.findByRole('heading', { level: 2, name: `Shortlisted (${count})` })).closest('section')!
}

describe('section "Shortlisted" of a project', () => {
  it('stands between the gatherings and the line-up', async () => {
    signedIn([spanned(1)])
    withGatherings({ upcoming: [entry(20)], pastAndCancelled: [] })
    server.use(getListShortlistMockHandler(shortlisted(1)), getListAskedMockHandler(askedMembers(1)))
    const { container } = renderApp('/projects/7')
    await askedTrigger(1)
    await shortlistSection(1)
    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(['Gatherings', 'Shortlisted (1)', 'Line-up (0)', 'Asked (1)'])
    expect(await violations(container)).toEqual([])
    expect(deutsch('shortlist-title', { count: 21 })).toBe('Vorgemerkt (21)')
  })

  it.each<[string, ProjectGatherings, ShortlistedMember[]]>([
    ['without a gathering', { upcoming: [], pastAndCancelled: [] }, []],
    ['with an upcoming gathering and nobody shortlisted', { upcoming: [entry(20)], pastAndCancelled: [] }, []],
    ['with shortlisted members', { upcoming: [entry(20)], pastAndCancelled: [] }, shortlisted(2)],
    ['with past gatherings only', { upcoming: [], pastAndCancelled: [entry(1, { begun: true, ended: true })] }, []],
  ])('has the only primary button of a project %s', async (_, gatherings, members) => {
    signedIn([spanned(1)])
    withGatherings(gatherings)
    server.use(getListShortlistMockHandler(members))
    renderApp('/projects/7')
    await shortlistSection(members.length)
    expect((await screen.findByRole('link', { name: 'Set line-up' })).getAttribute('data-variant')).toBe('outline')
    const primary = [...screen.getByRole('main').querySelectorAll('[data-variant="default"]')]
    expect(primary.map((button) => [button.textContent, button.getAttribute('href')])).toEqual([['Shortlist members', '/projects/7/shortlist']])
  })

  it('names the members by section as text, an inactive one marked', async () => {
    signedIn()
    const members = shortlisted(4, (index) => [1, null, 2, 1][index]!)
    members[2] = { ...members[2]!, firstName: 'Ben', lastName: 'Adler', active: false }
    server.use(getListShortlistMockHandler(members), getListSectionsMockHandler([soprano, alto]))
    renderApp('/projects/7')
    const section = await shortlistSection(4)
    expect(await within(section).findByText('Not invited yet')).toBeTruthy()
    const groups = within(section).getAllByRole('heading', { level: 3 })
    expect(groups.map((group) => [group.textContent, namesBelow(group)])).toEqual([
      ['Soprano (2)', ['Noted0 Member00', 'Noted3 Member03']],
      ['Alto (1)', ['Ben Adler Inactive']],
      ['No section (1)', ['Noted1 Member01']],
    ])
    expect(within(section).getAllByRole('link').map((link) => link.textContent)).toEqual(['Shortlist members'])
    expect(deutsch('shortlist-not-invited')).toBe('Noch nicht eingeladen')
  })

  it('marks a member who is taken off every gathering, after "Inactive" if both hold', async () => {
    signedIn()
    const members = shortlisted(3).map((member, index) => Object.assign(member, { takenOffEverywhere: index > 0, active: index < 2 }))
    server.use(getListShortlistMockHandler(members))
    renderApp('/projects/7')
    const section = await shortlistSection(3)
    const entries = await within(section).findAllByRole('listitem')
    expect(entries.map((item) => item.textContent)).toEqual(['Noted0 Member00', 'Noted1 Member01 taken off every gathering', 'Noted2 Member02 Inactive, taken off every gathering'])
    expect(within(section).getByText('taken off every gathering').className).toContain('text-muted-foreground')
    expect(deutsch('shortlist-taken-off')).toBe('von allen Treffen genommen')
  })

  it('says that nobody is shortlisted without a box', async () => {
    signedIn()
    renderApp('/projects/7')
    const section = await shortlistSection(0)
    expect(within(section).getByText('Nobody shortlisted.')).toBeTruthy()
    expect(within(section).queryByText('Not invited yet')).toBeNull()
    expect(deutsch('shortlist-empty')).toBe('Niemand vorgemerkt.')
  })

  it('folds by its own number of members and not by that of the line-up', async () => {
    signedIn()
    containersOf(390)
    withLineUp(lineUp(5, () => 2), [soprano, alto])
    server.use(getListShortlistMockHandler(shortlisted(24, (index) => (index < 18 ? 1 : 2))))
    renderApp('/projects/7')
    const section = await shortlistSection(24)
    await waitFor(() => expect(groupTriggers(section)).toEqual(['Soprano, 18 shortlisted false', 'Alto, 6 shortlisted false']))
    expect(within(section).queryAllByRole('listitem')).toEqual([])
    expect(await screen.findByRole('heading', { level: 3, name: 'Alto (5)' })).toBeTruthy()
    expect(deutsch('shortlist-group-trigger', { name: 'Alt', count: 6 })).toBe('Alt, 6 vorgemerkt')
    expect(deutsch('shortlist-no-section-trigger', { count: 2 })).toBe('Ohne Register, 2 vorgemerkt')
  })

  it('remembers an opened group apart from the same section of the line-up', async () => {
    signedIn()
    containersOf(390)
    withLineUp(lineUp(30, (index) => (index < 24 ? 1 : 2)), [soprano, alto])
    server.use(getListShortlistMockHandler(shortlisted(30, (index) => (index < 24 ? 1 : 2))))
    renderApp('/projects/7')
    await userEvent.click(await screen.findByRole('button', { name: 'Alto, 6 shortlisted' }))
    cleanup()
    renderApp('/projects/7')
    const section = await shortlistSection(30)
    await waitFor(() => expect(groupTriggers(section)).toEqual(['Soprano, 24 shortlisted false', 'Alto, 6 shortlisted true']))
    const inLineUp = (await screen.findByRole('heading', { level: 2, name: 'Line-up (30)' })).closest('section')!
    expect(groupTriggers(inLineUp)).toEqual(['Soprano, 24 in the line-up false', 'Alto, 6 in the line-up false'])
  })

  it('keeps its button and the line-up while the shortlist fails and loads it again', async () => {
    signedIn()
    withLineUp(lineUp(1))
    let failing = true
    server.use(http.get('*/api/projects/7/shortlist', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(shortlisted(1)))))
    renderApp('/projects/7')
    const section = (await screen.findByRole('heading', { level: 2, name: 'Shortlisted' })).closest('section')!
    expect(await within(section).findByText('The server did not answer. Try again in a moment.')).toBeTruthy()
    expect(within(section).getByRole('link', { name: 'Shortlist members' })).toBeTruthy()
    expect(await screen.findByText('First0 Last00')).toBeTruthy()
    failing = false
    await userEvent.click(within(section).getByRole('button', { name: 'Try again' }))
    expect(within(await shortlistSection(1)).getByText('Noted0 Member00')).toBeTruthy()
  })

  it('lists the names without groups while the sections fail and leaves the alert to the line-up', async () => {
    signedIn()
    server.use(getListShortlistMockHandler(shortlisted(3, () => 1)), http.get('*/api/sections', () => new HttpResponse(null, { status: 500 })))
    const { queryClient } = renderApp('/projects/7')
    expect(await oneAlertInLineUp(queryClient, ['/api/sections'])).toBeTruthy()
    const section = await shortlistSection(3)
    expect(within(section).getAllByRole('listitem')).toHaveLength(3)
    expect(within(section).queryByRole('heading', { level: 3 })).toBeNull()
  })
})

function shortlistServer(members: ShortlistedMember[], answer: (count: number) => Response | Promise<Response> = (count) => HttpResponse.json({ count }, { status: 201 }), takesEffect = true) {
  const state = { members, asked: [] as AskedMember[], takesEffect, answer, sent: [] as unknown[] }
  server.use(
    http.get('*/api/projects/7/shortlist', () => HttpResponse.json(state.members)),
    http.get('*/api/projects/7/asked', () => HttpResponse.json(state.asked)),
    http.post('*/api/projects/7/shortlist/invitations', async ({ request }) => {
      const body = (await request.json()) as { memberIds: number[] }
      state.sent.push(body)
      const invited = state.takesEffect ? state.members.filter((member) => body.memberIds.includes(member.memberId)) : []
      state.members = state.members.filter((member) => !invited.includes(member))
      state.asked = [...state.asked, ...invited.map(({ memberId, firstName, lastName }) => ({ ...askedMembers(1)[0]!, memberId, firstName, lastName }))]
      return state.answer(invited.length)
    }),
  )
  return state
}

function named(...firstNames: string[]): ShortlistedMember[] {
  return shortlisted(firstNames.length).map((member, index) => Object.assign(member, { firstName: firstNames[index]! }))
}

function withOpenGathering() {
  signedIn([spanned(1)])
  withGatherings({ upcoming: [entry(20)], pastAndCancelled: [] })
}

async function openShortlistDialog(count: number) {
  await userEvent.click(await screen.findByRole('button', { name: `Send invitations (${count})` }))
  return screen.findByRole('dialog', { name: 'Send invitations?' })
}

async function pressSend(dialog: HTMLElement) {
  await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitations' }))
}

function headingBehind(name: string) {
  return screen.findByRole('heading', { level: 2, name, hidden: true })
}

async function expectNoticeInFocus(text: string) {
  const notice = await screen.findByText(text)
  await waitFor(() => expect(document.activeElement).toBe(notice.closest('[data-slot="alert"]')))
}

function goneShortlist() {
  const reads: string[] = []
  server.use(
    http.get('*/api/projects/7/shortlist', ({ request }) => {
      reads.push(request.url)
      return gone()
    }),
  )
  return reads
}

const noAnswerText = 'The server did not answer. Try again in a moment.'

describe('action "Send invitations" of the section "Shortlisted"', () => {
  it('counts neither inactive members nor members taken off every gathering', async () => {
    withOpenGathering()
    const members = shortlisted(5)
    members[1]!.active = false
    members[3]!.takenOffEverywhere = true
    shortlistServer(members)
    const { container } = renderApp('/projects/7')
    const section = await shortlistSection(5)
    const button = await within(section).findByRole('button', { name: 'Send invitations (3)' })
    expect(button.getAttribute('data-variant')).toBe('outline')
    expect(button.compareDocumentPosition(within(section).getByText('Not invited yet')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
    expect(button.compareDocumentPosition(within(section).getByRole('list')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const primary = [...screen.getByRole('main').querySelectorAll('[data-variant="default"]')]
    expect(primary.map((element) => element.textContent)).toEqual(['Shortlist members'])
    expect(await violations(container)).toEqual([])
    expect(deutsch('shortlist-invite', { count: 21 })).toBe('Einladungen senden (21)')
  })

  it.each<[string, ProjectGatherings]>([
    ['an open gathering', { upcoming: [entry(20)], pastAndCancelled: [] }],
    ['no gathering', { upcoming: [], pastAndCancelled: [] }],
  ])('is missing with its reason without a recipient and with %s', async (_, gatherings) => {
    signedIn([spanned(1)])
    withGatherings(gatherings)
    const members = shortlisted(2)
    members[0]!.active = false
    members[1]!.takenOffEverywhere = true
    shortlistServer(members)
    renderApp('/projects/7')
    const section = await shortlistSection(2)
    if (gatherings.upcoming.length > 0) await screen.findByRole('link', { name: 'Probe 20' })
    else await screen.findByText(/^No gatherings yet\./)
    expect(within(section).getByText('Not invited yet')).toBeTruthy()
    expect(within(section).getAllByRole('listitem')).toHaveLength(2)
    expect(within(section).queryByRole('button')).toBeNull()
    expect(within(section).queryByText('Create an upcoming gathering first.')).toBeNull()
  })

  it.each<[string, ProjectGatherings]>([
    ['no gathering', { upcoming: [], pastAndCancelled: [] }],
    ['only a begun gathering', { upcoming: [entry(20, { begun: true })], pastAndCancelled: [] }],
    ['only a gathering past its deadline', { upcoming: [entry(20, { deadlinePassed: true })], pastAndCancelled: [] }],
  ])('stays focusable, opens nothing and names its reason with %s', async (_, gatherings) => {
    signedIn([spanned(1)])
    withGatherings(gatherings)
    shortlistServer(shortlisted(21))
    const { container } = renderApp('/projects/7')
    const button = await screen.findByRole<HTMLButtonElement>('button', { name: 'Send invitations (21)' })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById(button.getAttribute('aria-describedby')!)?.textContent).toBe('Create an upcoming gathering first.')
    button.focus()
    expect(document.activeElement).toBe(button)
    await userEvent.keyboard('{Enter}')
    await userEvent.click(button)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await violations(container)).toEqual([])
    expect(deutsch('project-invite-disabled')).toBe('Lege zuerst ein kommendes Treffen an.')
  })

  it('is missing while the gatherings fail and appears once they load again', async () => {
    signedIn([spanned(1)])
    shortlistServer(shortlisted(3))
    let failing = true
    server.use(http.get('*/api/projects/7/gatherings', () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json({ upcoming: [entry(20)], pastAndCancelled: [] }))))
    renderApp('/projects/7')
    const section = await shortlistSection(3)
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(within(section).getAllByRole('listitem')).toHaveLength(3)
    expect(within(section).queryByRole('button')).toBeNull()
    failing = false
    await userEvent.click(retry)
    expect(await within(section).findByRole('button', { name: 'Send invitations (3)' })).toBeTruthy()
  })
})

describe('dialog "Send invitations?"', () => {
  const upcoming = [entry(20), entry(21), entry(22), entry(23)]
  const pastAndCancelled = [entry(1, { begun: true, ended: true }), entry(24, { cancelled: true })]

  it.each([
    [4, upcoming, '4 members receive an invitation to the project Weihnachtsoratorium with 4 gatherings by mail.', '4 Mitglieder bekommen per Mail eine Einladung zum Projekt Weihnachtsoratorium mit 4 Treffen.'],
    [4, [entry(20)], '4 members receive an invitation to the project Weihnachtsoratorium with one gathering by mail.', '4 Mitglieder bekommen per Mail eine Einladung zum Projekt Weihnachtsoratorium mit einem Treffen.'],
    [1, [entry(20)], 'One member receives an invitation to the project Weihnachtsoratorium with one gathering by mail.', 'Ein Mitglied bekommt per Mail eine Einladung zum Projekt Weihnachtsoratorium mit einem Treffen.'],
    [1, upcoming, 'One member receives an invitation to the project Weihnachtsoratorium with 4 gatherings by mail.', 'Ein Mitglied bekommt per Mail eine Einladung zum Projekt Weihnachtsoratorium mit 4 Treffen.'],
  ])('says what %i members get, without sending', async (count, gatherings, english, inGerman) => {
    signedIn([spanned(1)])
    withGatherings({ upcoming: gatherings, pastAndCancelled })
    const state = shortlistServer(shortlisted(count))
    renderApp('/projects/7')
    const dialog = await openShortlistDialog(count)
    expect(within(dialog).getByText(english)).toBeTruthy()
    expect(state.sent).toEqual([])
    expect(deutsch('shortlist-invite-text', { count, name: 'Weihnachtsoratorium', gatherings: gatherings.length })).toBe(inGerman)
    expect(deutsch('shortlist-invite-title')).toBe('Einladungen senden?')
    expect(deutsch('shortlist-invite-send')).toBe('Einladungen senden')
  })

  it('names twelve recipients as text and puts thirteen behind "Show names"', async () => {
    withOpenGathering()
    shortlistServer(shortlisted(12))
    renderApp('/projects/7')
    const twelve = await openShortlistDialog(12)
    expect(within(twelve).getByText(/^Noted0 Member00, .*, and Noted11 Member11$/)).toBeTruthy()
    expect(within(twelve).queryByRole('button', { name: 'Show names' })).toBeNull()
    cleanup()
    shortlistServer(shortlisted(13))
    renderApp('/projects/7')
    const thirteen = await openShortlistDialog(13)
    expect(within(thirteen).queryByText(/Noted12 Member12/)).toBeNull()
    await userEvent.click(within(thirteen).getByRole('button', { name: 'Show names' }))
    expect(within(thirteen).getByText(/^Noted0 Member00, .*, and Noted12 Member12$/)).toBeTruthy()
  })

  it('keeps its text and names and sends to them after the shortlist grew behind it', async () => {
    withOpenGathering()
    const state = shortlistServer(named('Mia', 'Ben'))
    const { queryClient } = renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    state.members = named('Mia', 'Ben', 'Pia')
    await act(() => queryClient.invalidateQueries())
    await headingBehind('Shortlisted (3)')
    expect(within(dialog).getByText('Mia Member00 and Ben Member01')).toBeTruthy()
    expect(within(dialog).getByText(/^2 members receive/)).toBeTruthy()
    await pressSend(dialog)
    await expectNoticeInFocus('2 members invited.')
    expect(state.sent).toEqual([{ memberIds: [400, 401] }])
    expect(await screen.findByRole('button', { name: 'Send invitations (1)' })).toBeTruthy()
  })

  it('starts on "Back" and closes with Enter, Escape and a click outside without a send', async () => {
    withOpenGathering()
    const state = shortlistServer(shortlisted(2))
    renderApp('/projects/7')
    const button = await screen.findByRole('button', { name: 'Send invitations (2)' })
    for (const close of [() => userEvent.keyboard('{Enter}'), () => userEvent.keyboard('{Escape}'), clickOutsideDialog]) {
      const dialog = await openShortlistDialog(2)
      await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Back' })))
      await close()
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await waitFor(() => expect(document.activeElement).toBe(button))
    }
    expect(state.sent).toEqual([])
  })

  it('stays open and locked during the send', async () => {
    withOpenGathering()
    const answers: ((response: Response) => void)[] = []
    shortlistServer(shortlisted(2), () => new Promise((resolve) => answers.push(resolve)))
    renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    await pressSend(dialog)
    await waitFor(() => expect(answers).toHaveLength(1))
    await userEvent.keyboard('{Escape}')
    await clickOutsideDialog()
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Back' }).disabled).toBe(true)
    expect(isLocked(within(dialog).getByRole('button', { name: 'Send invitations' }))).toBe(true)
    answers[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    await expectNoticeInFocus('2 members invited.')
  })
})

async function afterLostAnswer() {
  withOpenGathering()
  const state = shortlistServer(named('Mia', 'Ben'), () => HttpResponse.error())
  renderApp('/projects/7')
  const dialog = await openShortlistDialog(2)
  await pressSend(dialog)
  expect(await within(dialog).findByText(noAnswerText)).toBeTruthy()
  await headingBehind('Shortlisted (0)')
  await screen.findByRole('button', { name: 'Asked (2)', hidden: true })
  expect(screen.getByRole('dialog')).toBe(dialog)
  expect(within(dialog).getByText('Mia Member00 and Ben Member01')).toBeTruthy()
  expect(within(dialog).getByText(noAnswerText)).toBeTruthy()
  return { state, dialog }
}

describe('result of "Send invitations"', () => {
  it('shows the notice beside the new state of both sections', async () => {
    withOpenGathering()
    const members = shortlisted(5)
    members[2]!.active = false
    const state = shortlistServer(members)
    renderApp('/projects/7')
    await pressSend(await openShortlistDialog(4))
    await screen.findByText('4 members invited.')
    expect(screen.getByRole('heading', { level: 2, name: 'Shortlisted (1)' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Asked (4)' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Send invitations/ })).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    await expectNoticeInFocus('4 members invited.')
    expect(state.sent).toEqual([{ memberIds: [400, 401, 403, 404] }])
    expect(deutsch('invitations-sent', { count: 4 })).toBe('4 Mitglieder eingeladen.')
  })

  it('shows the members it asked although the first read of the asked members started before the send', async () => {
    withOpenGathering()
    const state = shortlistServer(shortlisted(2))
    const firstRead: ((response: Response) => void)[] = []
    server.use(http.get('*/api/projects/7/asked', () => (state.sent.length > 0 ? HttpResponse.json(state.asked) : new Promise<Response>((resolve) => firstRead.push(resolve)))))
    renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    await waitFor(() => expect(firstRead).toHaveLength(1))
    await pressSend(dialog)
    await headingBehind('Shortlisted (0)')
    firstRead[0]!(HttpResponse.json([]))
    await expectNoticeInFocus('2 members invited.')
    expect(screen.getByRole('button', { name: 'Asked (2)' })).toBeTruthy()
  })

  it('opens the page that waits for the same first read when the mails go out during the navigation', async () => {
    withOpenGathering()
    const answers: ((response: Response) => void)[] = []
    const state = shortlistServer(shortlisted(2), () => new Promise((resolve) => answers.push(resolve)))
    const firstRead: ((response: Response) => void)[] = []
    const membersRead = vi.fn<() => Member[]>(() => [ada])
    server.use(
      getListProjectsMockHandler([oratorio]),
      getListMembersMockHandler(membersRead),
      http.get('*/api/projects/7/asked', () => (state.sent.length > 0 ? HttpResponse.json(state.asked) : new Promise<Response>((resolve) => firstRead.push(resolve)))),
    )
    const { router } = renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    await waitFor(() => expect(firstRead).toHaveLength(1))
    await pressSend(dialog)
    await waitFor(() => expect(answers).toHaveLength(1))
    act(() => void router.navigate({ to: '/projects/$projectId/shortlist', params: { projectId: '7' } }))
    await waitFor(() => expect(membersRead).toHaveBeenCalled())
    answers[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Shortlist members' })).toBeTruthy()
  })

  it('opens another project whose first read runs when the mails go out', async () => {
    withOpenGathering()
    const answers: ((response: Response) => void)[] = []
    shortlistServer(shortlisted(2), () => new Promise((resolve) => answers.push(resolve)))
    const openings: ((response: Response) => void)[] = []
    server.use(http.get('*/api/projects/8', () => new Promise<Response>((resolve) => openings.push(resolve))))
    const { router } = renderApp('/projects/7')
    await pressSend(await openShortlistDialog(2))
    await waitFor(() => expect(answers).toHaveLength(1))
    act(() => void router.navigate({ to: '/projects/$projectId', params: { projectId: '8' } }))
    await waitFor(() => expect(openings).toHaveLength(1))
    answers[0]!(HttpResponse.json({ count: 2 }, { status: 201 }))
    await headingBehind('Shortlisted (0)')
    await waitFor(() => expect(openings).toHaveLength(2))
    openings[1]!(HttpResponse.json({ ...oratorio, id: 8, name: 'Passion' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Passion' })).toBeTruthy()
  })

  it('says that nobody was left when another organizer sent first', async () => {
    withOpenGathering()
    const state = shortlistServer(shortlisted(2))
    renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    state.members = []
    await pressSend(dialog)
    await expectNoticeInFocus('Nobody new to invite.')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(deutsch('invitations-sent', { count: 0 })).toBe('Niemand Neues einzuladen.')
  })

  it('puts the focus on the main heading when the button is gone after a lost answer', async () => {
    const { dialog } = await afterLostAnswer()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })))
    expect(screen.queryByRole('button', { name: /^Send invitations/ })).toBeNull()
  })

  it('moves the focus from the button to the main heading when the page loads again without recipients', async () => {
    withOpenGathering()
    const state = shortlistServer(named('Mia', 'Ben'))
    const { queryClient } = renderApp('/projects/7')
    const button = await screen.findByRole('button', { name: 'Send invitations (2)' })
    button.focus()
    state.members = []
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(button.isConnected).toBe(false))
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Weihnachtsoratorium' }))
  })

  it('leaves the page where the organizer scrolled to when the button with the focus leaves', async () => {
    withOpenGathering()
    const state = shortlistServer(named('Mia', 'Ben'))
    const { queryClient } = renderApp('/projects/7')
    const button = await screen.findByRole('button', { name: 'Send invitations (2)' })
    button.focus()
    const focus = vi.spyOn(screen.getByRole('heading', { level: 1 }), 'focus')
    state.members = []
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(button.isConnected).toBe(false))
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
  })

  it('leaves the page where the organizer scrolled to when the dialog closes after the button left', async () => {
    const { dialog } = await afterLostAnswer()
    const focus = vi.spyOn(screen.getByRole('heading', { level: 1, hidden: true }), 'focus')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(focus).toHaveBeenCalled())
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
  })

  it('keeps the focus on the button when the page loads again without an open gathering', async () => {
    withOpenGathering()
    shortlistServer(named('Mia', 'Ben'))
    const { queryClient } = renderApp('/projects/7')
    const button = await screen.findByRole('button', { name: 'Send invitations (2)' })
    button.focus()
    withGatherings({ upcoming: [], pastAndCancelled: [entry(20, { cancelled: true })] })
    await act(() => queryClient.invalidateQueries())
    await waitFor(() => expect(button.isConnected).toBe(false))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send invitations (2)' }))
  })

  it('invites nobody twice on a second press after a lost answer', async () => {
    const { state, dialog } = await afterLostAnswer()
    state.answer = (count) => HttpResponse.json({ count }, { status: 201 })
    await pressSend(dialog)
    await expectNoticeInFocus('Nobody new to invite.')
    expect(screen.getByRole('button', { name: 'Asked (2)' })).toBeTruthy()
  })

  it('invites on a second press after a lost request', async () => {
    withOpenGathering()
    const state = shortlistServer(named('Mia', 'Ben'), () => HttpResponse.error(), false)
    renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    await pressSend(dialog)
    expect(await within(dialog).findByText(noAnswerText)).toBeTruthy()
    expect(await headingBehind('Shortlisted (2)')).toBeTruthy()
    state.takesEffect = true
    state.answer = (count) => HttpResponse.json({ count }, { status: 201 })
    await pressSend(dialog)
    await expectNoticeInFocus('2 members invited.')
  })

  it('shows a failure of the server before the page has loaded again', async () => {
    withOpenGathering()
    shortlistServer(named('Mia', 'Ben'), serverFailure, false)
    renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    let reads = 0
    server.use(http.get('*/api/projects/7/shortlist', () => new Promise<Response>(() => (reads += 1))))
    await pressSend(dialog)
    const alert = within(dialog).getByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe(failedText))
    await waitFor(() => expect(reads).toBe(1))
    const send = within(dialog).getByRole('button', { name: 'Send invitations' })
    await waitFor(() => expect(isLocked(send)).toBe(false))
    expect(within(dialog).getByText('Mia Member00 and Ben Member01')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send invitations (2)' })))
  })

  it('shows a refusal and disables the button behind the dialog', async () => {
    withOpenGathering()
    shortlistServer(shortlisted(2), () => refusal('project', 'noOpenGathering'), false)
    renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    withGatherings({ upcoming: [], pastAndCancelled: [entry(20, { cancelled: true })] })
    await pressSend(dialog)
    const alert = within(dialog).getByRole('alert')
    await waitFor(() => expect(alert.textContent).toBe('No gathering of this project takes responses at the moment.'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send invitations (2)', hidden: true }).getAttribute('aria-disabled')).toBe('true'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Send invitations (2)' })))
  })

  it('says in the open dialog that the project is gone without reading the page again', async () => {
    withOpenGathering()
    shortlistServer(shortlisted(2), gone, false)
    renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    const reads = goneShortlist()
    await pressSend(dialog)
    expect(await within(dialog).findByText('This project no longer exists.')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(reads).toEqual([])
  })

  it('opens the sign-in page without reading the page again when the session has ended', async () => {
    withOpenGathering()
    shortlistServer(shortlisted(2), () => new HttpResponse(null, { status: 401 }), false)
    renderApp('/projects/7')
    const dialog = await openShortlistDialog(2)
    const reads = goneShortlist()
    const focusReturned = vi.spyOn(focusModule, 'focusButtonOrPage')
    onTestFinished(() => focusReturned.mockRestore())
    await pressSend(dialog)
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
    await waitFor(() => expect(focusReturned).toHaveBeenCalled())
    expect(document.activeElement).toBe(screen.getByLabelText('Mail address'))
    expect(reads).toEqual([])
  })
})

describe('old address of the page that invited members to a project', () => {
  it.each(['/projects/7/invite', '/projects/7/invite?step=check'])('opens the project from %s without an open gathering and takes no step of its own in the history', async (address) => {
    signedIn()
    const history = createMemoryHistory({ initialEntries: ['/gatherings'] })
    const { router } = renderApp(history)
    await screen.findByRole('heading', { level: 1, name: 'Gatherings' })
    act(() => router.history.push(address))
    expect(await screen.findByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })).toBeTruthy()
    expect(router.state.location.href).toBe('/projects/7')
    act(() => router.history.back())
    expect(await screen.findByRole('heading', { level: 1, name: 'Gatherings' })).toBeTruthy()
    expect(router.state.location.href).toBe('/gatherings')
  })

  it('says that an unknown project does not exist', async () => {
    signedIn()
    const { router } = renderApp('/projects/99/invite')
    expect(await screen.findByText('Perhaps the project was deleted.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/projects/99')
  })
})

function askedServer(members: AskedMember[], answer: (count: number) => Response | Promise<Response> = accepted(members.length)) {
  withOpenGathering()
  const state = { members, answer, sent: [] as unknown[], reads: 0 }
  server.use(
    http.get('*/api/projects/7/asked', () => {
      state.reads += 1
      return HttpResponse.json(state.members)
    }),
    http.post('*/api/projects/7/invitations', async ({ request }) => {
      const body = (await request.json()) as { memberIds: number[] }
      state.sent.push(body)
      return state.answer(body.memberIds.length)
    }),
  )
  return state
}

async function openAskedDialog() {
  await userEvent.click(await screen.findByRole('button', { name: 'Invite again' }))
  return screen.findByRole('dialog', { name: 'Invite asked members again?' })
}

function sendAgain(dialog: HTMLElement) {
  return within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Invite again' })
}

function tickedNames(dialog: HTMLElement) {
  return within(dialog).queryAllByRole('checkbox', { checked: true }).map((checkbox) => checkbox.closest('li')!.textContent)
}

describe('dialog "Invite asked members again?"', () => {
  it.each([
    [0, '0 members receive another invitation to the project Passion by mail. An old link stops working then.', '0 Mitglieder bekommen per Mail noch einmal eine Einladung zum Projekt Passion. Ein alter Link funktioniert dann nicht mehr.'],
    [1, 'One member receives another invitation to the project Passion by mail. An old link stops working then.', 'Ein Mitglied bekommt per Mail noch einmal eine Einladung zum Projekt Passion. Ein alter Link funktioniert dann nicht mehr.'],
    [6, '6 members receive another invitation to the project Passion by mail. An old link stops working then.', '6 Mitglieder bekommen per Mail noch einmal eine Einladung zum Projekt Passion. Ein alter Link funktioniert dann nicht mehr.'],
  ])('says what %i members get in both languages', (count, inEnglish, inGerman) => {
    expect(englishText('asked-invite-all-text', { count, name: 'Passion' })).toBe(inEnglish)
    expect(deutsch('asked-invite-all-text', { count, name: 'Passion' })).toBe(inGerman)
    expect(deutsch('asked-invite-all-title')).toBe('Angefragte erneut einladen?')
  })

  it('lists the active asked members ticked with their declines, without a request or another page', async () => {
    const state = askedServer(askedMembers(4, (index) => ({ declineCount: index === 1 ? 2 : 0, active: index !== 2, mail: index === 0 ? 'failed' : 'sent' })))
    const { router, container } = renderApp('/projects/7')
    const dialog = await openAskedDialog()
    expect(tickedNames(dialog)).toEqual(['Asked0 Member00', 'Asked1 Member01declines 2 gatherings', 'Asked3 Member03'])
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(3)
    expect(within(dialog).getByText(/^3 members receive another invitation to the project Weihnachtsoratorium/)).toBeTruthy()
    expect(within(dialog).getAllByRole('button').map(labelOf)).toEqual(['Back', 'Invite again'])
    expect(router.state.location.href).toBe('/projects/7')
    expect(state.sent).toEqual([])
    expect(await violations(container)).toEqual([])
  })

  it('follows a press on a name with its number and sends to nobody without a tick', async () => {
    const state = askedServer(askedMembers(2))
    renderApp('/projects/7')
    const dialog = await openAskedDialog()
    await userEvent.click(within(dialog).getByText('Asked0 Member00'))
    expect(within(dialog).getByText(/^One member receives/)).toBeTruthy()
    await userEvent.click(within(dialog).getByText('Asked1 Member01'))
    expect(within(dialog).getByText(/^0 members receive/)).toBeTruthy()
    expect(sendAgain(dialog).disabled).toBe(true)
    await userEvent.click(sendAgain(dialog))
    expect(state.sent).toEqual([])
    await userEvent.click(within(dialog).getByText('Asked1 Member01'))
    expect(sendAgain(dialog).disabled).toBe(false)
    expect(tickedNames(dialog)).toEqual(['Asked1 Member01'])
  })

  it('ticks every member again after it was closed', async () => {
    askedServer(askedMembers(2))
    renderApp('/projects/7')
    const dialog = await openAskedDialog()
    await userEvent.click(within(dialog).getByText('Asked0 Member00'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(tickedNames(await openAskedDialog())).toEqual(['Asked0 Member00', 'Asked1 Member01'])
  })

  it('keeps its list and a cleared tick when the asked members change behind it', async () => {
    const state = askedServer(askedMembers(3))
    const { queryClient } = renderApp('/projects/7')
    const dialog = await openAskedDialog()
    await userEvent.click(within(dialog).getByText('Asked0 Member00'))
    state.members = askedMembers(5).slice(1)
    await act(() => queryClient.invalidateQueries())
    await screen.findByRole('button', { name: 'Asked (4)', hidden: true })
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(3)
    expect(tickedNames(dialog)).toEqual(['Asked1 Member01', 'Asked2 Member02'])
  })

  it('starts on "Back" and closes with Enter, Escape and a click outside without a send', async () => {
    const state = askedServer(askedMembers(2))
    renderApp('/projects/7')
    const button = await screen.findByRole('button', { name: 'Invite again' })
    for (const close of [() => userEvent.keyboard('{Enter}'), () => userEvent.keyboard('{Escape}'), clickOutsideDialog]) {
      const dialog = await openAskedDialog()
      await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Back' })))
      await close()
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await waitFor(() => expect(document.activeElement).toBe(button))
    }
    expect(state.sent).toEqual([])
  })

  it('stays open with locked buttons and checkboxes during the send', async () => {
    const answers: ((response: Response) => void)[] = []
    askedServer(askedMembers(2), () => new Promise((resolve) => answers.push(resolve)))
    renderApp('/projects/7')
    const dialog = await openAskedDialog()
    await userEvent.click(sendAgain(dialog))
    await waitFor(() => expect(answers).toHaveLength(1))
    await userEvent.keyboard('{Escape}')
    await clickOutsideDialog()
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Back' }).disabled).toBe(true)
    expect(within(dialog).getAllByRole<HTMLButtonElement>('checkbox').map(({ disabled }) => disabled)).toEqual([true, true])
    expect(isLocked(sendAgain(dialog))).toBe(true)
    answers[0]!(accepted(2)())
    await expectNoticeInFocus('2 members invited.')
  })

  it('invites nobody a second time when the organizer leaves the page during the send and comes back', async () => {
    const answers: ((response: Response) => void)[] = []
    const state = askedServer(askedMembers(2), () => new Promise((resolve) => answers.push(resolve)))
    const { router } = renderApp('/projects/7')
    await userEvent.click(sendAgain(await openAskedDialog()))
    await waitFor(() => expect(answers).toHaveLength(1))
    await act(() => router.navigate({ to: '/projects/$projectId/edit', params: { projectId: '7' } }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    act(() => router.history.back())
    const button = await screen.findByRole('button', { name: 'Invite again' })
    expect(isLocked(button)).toBe(true)
    await userEvent.click(button)
    expect(screen.queryByRole('dialog')).toBeNull()
    answers[0]!(accepted(2)())
    await waitFor(() => expect(isLocked(screen.getByRole('button', { name: 'Invite again' }))).toBe(false))
    expect(state.sent).toHaveLength(1)
  })
})

describe('result of "Invite again" for several asked members', () => {
  it('sends exactly the ticked members and shows the notice beside the new state', async () => {
    const state = askedServer(askedMembers(3))
    state.answer = (count) => {
      state.members = askedMembers(4)
      return accepted(count)()
    }
    renderApp('/projects/7')
    const dialog = await openAskedDialog()
    await userEvent.click(within(dialog).getByText('Asked0 Member00'))
    await userEvent.click(within(dialog).getByText('Asked1 Member01'))
    await userEvent.click(within(dialog).getByText('Asked0 Member00'))
    await userEvent.click(sendAgain(dialog))
    await screen.findByText('2 members invited.')
    expect(screen.getByRole('button', { name: 'Asked (4)' })).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await expectNoticeInFocus('2 members invited.')
    expect(state.sent).toEqual([{ memberIds: [300, 302] }])
    expect(deutsch('invitations-sent', { count: 2 })).toBe('2 Mitglieder eingeladen.')
  })

  it('names the number of the server when it is lower than the ticks', async () => {
    const state = askedServer(askedMembers(2), accepted(1))
    renderApp('/projects/7')
    await userEvent.click(sendAgain(await openAskedDialog()))
    await expectNoticeInFocus('One member invited.')
    expect(state.sent).toEqual([{ memberIds: [300, 301] }])
  })

  it('says that no invitation went out when the server skips every ticked member', async () => {
    askedServer(askedMembers(1), accepted(0))
    renderApp('/projects/7')
    await userEvent.click(sendAgain(await openAskedDialog()))
    await expectNoticeInFocus('No invitation went out.')
    expect(deutsch('asked-invited-nobody')).toBe('Es ging keine Einladung hinaus.')
  })

  it.each([
    ['a failure of the server', serverFailure, failedText],
    ['a refusal', () => refusal('project', 'noOpenGathering'), 'No gathering of this project takes responses at the moment.'],
    ['a lost answer', () => HttpResponse.error(), noAnswerText],
  ])('keeps the ticks after %s, reads the page again and returns the focus', async (_, answer, text) => {
    const state = askedServer(askedMembers(3), answer)
    renderApp('/projects/7')
    const dialog = await openAskedDialog()
    await userEvent.click(within(dialog).getByText('Asked1 Member01'))
    const readsBefore = state.reads
    await userEvent.click(sendAgain(dialog))
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toBe(text))
    await waitFor(() => expect(state.reads).toBe(readsBefore + 1))
    await waitFor(() => expect(isLocked(sendAgain(dialog))).toBe(false))
    expect(tickedNames(dialog)).toEqual(['Asked0 Member00', 'Asked2 Member02'])
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Invite again' })))
    expect(deutsch('error-no-open-gathering')).toBe('Zurzeit nimmt kein Treffen dieses Projekts Antworten an.')
  })

  it.each<[string, (state: ReturnType<typeof askedServer>) => void]>([
    ['the section', (state) => (state.members = [])],
    ['the open gathering', () => withGatherings({ upcoming: [], pastAndCancelled: [entry(20, { cancelled: true })] })],
  ])('stays with its failure when %s is gone behind it and then puts the focus on the main heading', async (_, vanish) => {
    const state = askedServer(askedMembers(2), serverFailure)
    renderApp('/projects/7')
    const dialog = await openAskedDialog()
    vanish(state)
    await userEvent.click(sendAgain(dialog))
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toBe(failedText))
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Invite again', hidden: true })).toHaveLength(1))
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(tickedNames(dialog)).toHaveLength(2)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Weihnachtsoratorium' })))
  })

  it('says in the open dialog that the project is gone without reading the page again', async () => {
    const state = askedServer(askedMembers(2), gone)
    renderApp('/projects/7')
    const dialog = await openAskedDialog()
    const readsBefore = state.reads
    await userEvent.click(sendAgain(dialog))
    expect(await within(dialog).findByText('This project no longer exists.')).toBeTruthy()
    expect(tickedNames(dialog)).toHaveLength(2)
    expect(state.reads).toBe(readsBefore)
  })

  it('opens the sign-in page without reading the page again when the session has ended', async () => {
    const state = askedServer(askedMembers(2), () => new HttpResponse(null, { status: 401 }))
    renderApp('/projects/7')
    const dialog = await openAskedDialog()
    const readsBefore = state.reads
    await userEvent.click(sendAgain(dialog))
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy()
    expect(state.reads).toBe(readsBefore)
  })
})

async function openNew() {
  signedIn()
  const sent: unknown[] = []
  server.use(
    http.post('*/api/projects', async ({ request }) => {
      sent.push(await request.json())
      return HttpResponse.json({ errors: [{ field: 'name', code: 'taken', conflict: 'Passion' }] }, { status: 422 })
    }),
  )
  renderApp('/projects/new')
  const name = await screen.findByLabelText<HTMLInputElement>('Name')
  return { sent, name, description: screen.getByLabelText<HTMLTextAreaElement>('Description (optional)') }
}

function enter(field: HTMLElement, value: string) {
  fireEvent.change(field, { target: { value } })
}

function errorAt(field: HTMLElement) {
  return document.getElementById(field.getAttribute('aria-describedby') ?? '')?.textContent
}

describe('check of the form of a project before the request', () => {
  it.each([
    ['name', '   ', 'Fill in this field.'],
    ['name', 'x'.repeat(101), 'This is too long.'],
    ['name', '\u{1d11e}'.repeat(101), 'This is too long.'],
    ['name', 'Johannes\tpassion', 'This value is not valid.'],
    ['description', 'x'.repeat(2010), 'The description has 2010 characters. At most 2,000 are allowed.'],
    ['description', 'Two\u0007parts', 'This value is not valid.'],
  ] as const)('refuses a %s of "%s" and keeps it', async (refused, value, text) => {
    const form = await openNew()
    enter(form.name, 'Passion')
    const field = form[refused]
    enter(field, value)
    await save()
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(errorAt(field)).toBe(text)
    expect(field.value).toBe(value)
    expect(form.sent).toEqual([])
  })

  it.each([
    ['x'.repeat(100), 'x'.repeat(100)],
    [` ${'x'.repeat(100)} `, 'x'.repeat(100)],
    ['\u{1d11e}'.repeat(100), '\u{1d11e}'.repeat(100)],
  ])('sends the name "%s"', async (entered, sent) => {
    const form = await openNew()
    enter(form.name, entered)
    enter(form.description, 'Two\n\tlines')
    await save()
    await waitFor(() => expect(form.sent).toEqual([{ name: sent, description: 'Two\n\tlines' }]))
  })

  it('shows no error before the first submit', async () => {
    const { name } = await openNew()
    await userEvent.click(name)
    await userEvent.tab()
    expect(name.getAttribute('aria-invalid')).toBeNull()
    await userEvent.click(name)
    await userEvent.paste('x'.repeat(101))
    await userEvent.tab()
    expect(name.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByText('This is too long.')).toBeNull()
  })

  it('shows an error until the value is one the client accepts', async () => {
    const { name } = await openNew()
    enter(name, 'x'.repeat(102))
    await save()
    await waitFor(() => expect(errorAt(name)).toBe('This is too long.'))
    await userEvent.type(name, '{Backspace}')
    expect(errorAt(name)).toBe('This is too long.')
    await userEvent.type(name, '{Backspace}')
    await waitFor(() => expect(name.getAttribute('aria-invalid')).toBeNull())
    expect(screen.queryByText('This is too long.')).toBeNull()
    await userEvent.type(name, 'x')
    await waitFor(() => expect(errorAt(name)).toBe('This is too long.'))
  })

  it('counts the description again after each change', async () => {
    const { name, description } = await openNew()
    enter(name, 'Passion')
    enter(description, 'x'.repeat(2010))
    await save()
    await waitFor(() => expect(errorAt(description)).toContain('2010 characters'))
    enter(description, 'x'.repeat(2005))
    await waitFor(() => expect(errorAt(description)).toBe('The description has 2005 characters. At most 2,000 are allowed.'))
  })

  it('drops the refusal of the server once the value changes', async () => {
    const { name, sent } = await openNew()
    enter(name, 'passion')
    await save()
    await waitFor(() => expect(errorAt(name)).toBe('A project named Passion already exists. Choose another name.'))
    await waitFor(() => expect(document.activeElement).toBe(name))
    expect(sent).toHaveLength(1)
    await userEvent.type(name, 's')
    await waitFor(() => expect(name.getAttribute('aria-invalid')).toBeNull())
    expect(screen.queryByText(/already exists/)).toBeNull()
  })

  it('tells which field is required and marks the optional one', async () => {
    const { name, description } = await openNew()
    expect([name.ariaRequired, name.required, name.ariaInvalid]).toEqual(['true', false, null])
    expect(description.ariaRequired).toBeNull()
    expect(deutsch('gathering-description')).toBe('Beschreibung (freiwillig)')
  })
})
