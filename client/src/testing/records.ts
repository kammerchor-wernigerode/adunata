import { http, HttpResponse } from 'msw'
import type { SetupServer } from 'msw/node'
import type { Gathering, GatheringLineUpMember, LineUpMember, ListedProject, Member, OverviewRow } from '@/api/generated/model'
import { gone } from '@/testing/answers'
import { pendingInvitations } from '@/testing/pendingInvitations'

export const ada: Member = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'ada@example.org', language: 'en', active: true, sectionId: null }
export const clara: Member = { ...ada, id: 2, firstName: 'Clara', lastName: 'Schumann', sectionId: 3 }
export const oratorio: ListedProject = { id: 7, name: 'Weihnachtsoratorium', description: null, firstDay: '2099-03-12', lastDay: '2099-03-14', gatheringCount: 1, past: false, activeLineUpCount: 1 }
export const concert: Gathering = {
  id: 5,
  title: 'Concert',
  places: ['Wernigerode'],
  placesProbable: false,
  daysProbable: false,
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
export const rehearsal: Gathering = { ...concert, id: 6, title: 'Rehearsal', projectIds: [7], projects: [{ id: 7, name: 'Weihnachtsoratorium' }] }
export const counts = { accepted: 0, tentative: 0, declined: 0, pending: 1, notified: 1 }
export const totals = { accepted: 0, tentative: 0, declined: 0, pending: 1, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }
export const row: OverviewRow = {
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
  remindable: true,
  notifiable: false,
  mail: 'failed',
}
export const inProject: LineUpMember = { memberId: 2, firstName: 'Clara', lastName: 'Schumann', sectionId: 3, active: true, counts, lapsingAcceptances: 0, remindable: false, notifiable: false, linkActive: false }
export const atGathering: GatheringLineUpMember = { invitationId: 40, memberId: 2, firstName: 'Clara', lastName: 'Schumann', sectionId: 3, active: true, status: 'pending', notified: true, takenOut: false }

export function serveRecords(server: SetupServer) {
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
    http.get('*/api/projects/7/shortlist', unlessDeleted('project', [])),
    http.get('*/api/projects/7/gatherings', unlessDeleted('project', { upcoming: [{ gathering: rehearsal, counts, otherProjects: [] }], pastAndCancelled: [] })),
    ...[concert, rehearsal].flatMap((gathering) => [
      http.get(`*/api/gatherings/${gathering.id}`, unlessDeleted('gathering', gathering)),
      http.get(`*/api/gatherings/${gathering.id}/counts`, unlessDeleted('gathering', pendingInvitations(1))),
      http.get(`*/api/gatherings/${gathering.id}/line-up`, unlessDeleted('gathering', [atGathering])),
      http.get(`*/api/gatherings/${gathering.id}/invitations`, () => HttpResponse.json([])),
      http.get(`*/api/gatherings/${gathering.id}/overview`, () =>
        deleted.has('gathering') ? gone() : HttpResponse.json({ ...(deleted.has('invitation') ? { rows: [], totals: { ...totals, pending: 0 } } : { rows: [row], totals }), sections: [], cancellationMails: 0, leftToInvite: 0 }),
      ),
    ]),
  )
  return deleted
}
