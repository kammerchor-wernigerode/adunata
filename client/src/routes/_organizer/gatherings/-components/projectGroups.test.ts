import { describe, expect, it } from 'vitest'
import type { Gathering, ListedGathering, ListedProject } from '@/api/generated/model'
import { projectSections } from './projectGroups'

const counts = { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 }
const base: Gathering = {
  id: 0,
  title: '',
  places: ['Wernigerode'],
  placesProbable: false,
  daysProbable: false,
  description: null,
  start: { date: '2027-03-12' },
  end: { date: '2027-03-12' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}

function listed(id: number, firstDay: string, lastDay: string, projectIds: number[], ended = false): ListedGathering {
  return { gathering: { ...base, id, title: `Gathering ${id}`, start: { date: firstDay }, end: { date: lastDay }, projectIds, ended }, counts }
}

function project(id: number, name: string, past = false, lastDay: string | null = null): ListedProject {
  return { id, name, description: null, firstDay: lastDay, lastDay, gatheringCount: 0, past, activeLineUpCount: 0 }
}

const edge = (clock: string) => ({ dateTime: `2027-06-19T${clock}:00+02:00`, timeZone: 'Europe/Berlin' })
const ids = (rows: ListedGathering[]) => rows.map((row) => row.gathering.id)

describe('sections of the gathering list by project', () => {
  it('orders gatherings of one day by their start time, those without a time first', () => {
    const at = (id: number, time: string) => {
      const entry = listed(id, '', '', [1])
      return { ...entry, gathering: { ...entry.gathering, start: edge(time), end: edge('23:00') } }
    }
    const sections = projectSections({ upcoming: [at(1, '19:00'), at(2, '10:00'), listed(3, '2027-06-19', '2027-06-19', [1])], past: [], projects: [project(1, 'Passion')] }, 'en')
    expect(sections.current.map((group) => ids(group.gatherings))).toEqual([[3, 2, 1]])
  })

  it('lists every gathering of a current project by first day, past and upcoming together', () => {
    const sections = projectSections({
      upcoming: [listed(2, '2027-03-20', '2027-03-20', [1]), listed(3, '2027-04-10', '2027-04-10', [1])],
      past: [listed(1, '2027-03-01', '2027-03-02', [1], true)],
      projects: [project(1, 'Weihnachtsoratorium')],
    }, 'en')
    expect(sections.current.map((group) => ids(group.gatherings))).toEqual([[1, 2, 3]])
  })

  it('puts a gathering in two projects under both and names the other one', () => {
    const sections = projectSections({
      upcoming: [listed(1, '2027-03-20', '2027-03-20', [1, 2])],
      past: [],
      projects: [project(1, 'Weihnachtsoratorium'), project(2, 'Passion')],
    }, 'en')
    expect(sections.current.map((group) => group.gatherings.map((row) => row.otherProjects))).toEqual([[['Passion']], [['Weihnachtsoratorium']]])
  })

  it('puts a gathering in a current and a past project under both', () => {
    const sections = projectSections({
      upcoming: [],
      past: [listed(1, '2026-03-01', '2026-03-01', [1, 2], true)],
      projects: [project(1, 'Current'), project(2, 'Past', true, '2026-03-01')],
    }, 'en')
    expect(ids(sections.current[0]!.gatherings)).toEqual([1])
    expect(ids(sections.pastProjects[0]!.groups[0]!.gatherings)).toEqual([1])
    expect(sections.pastWithoutProject).toEqual([])
  })

  it('names the other projects by name ignoring case', () => {
    const sections = projectSections({
      upcoming: [listed(1, '2027-03-20', '2027-03-20', [1, 2, 3])],
      past: [],
      projects: [project(1, 'Weihnachtsoratorium'), project(2, 'passion'), project(3, 'Johannes')],
    }, 'en')
    expect(sections.current[0]!.gatherings[0]!.otherProjects).toEqual(['Johannes', 'passion'])
  })

  it('names the other projects in the order of the language of the reader', () => {
    const list = {
      upcoming: [listed(1, '2027-03-20', '2027-03-20', [1, 2, 3, 4])],
      past: [],
      projects: [project(1, 'Weihnachtsoratorium'), project(2, 'Zebra'), project(3, 'Österreich'), project(4, 'Passion')],
    }
    expect(projectSections(list, 'de').current[0]!.gatherings[0]!.otherProjects).toEqual(['Österreich', 'Passion', 'Zebra'])
    expect(projectSections(list, 'sv').current[0]!.gatherings[0]!.otherProjects).toEqual(['Passion', 'Zebra', 'Österreich'])
  })

  it('tells names apart that differ only by an accent', () => {
    const sections = projectSections(
      {
        upcoming: [listed(1, '2027-03-20', '2027-03-20', [1, 2, 3])],
        past: [],
        projects: [project(1, 'Weihnachtsoratorium'), project(2, 'Müller'), project(3, 'muller')],
      },
      'de',
    )
    expect(sections.current[0]!.gatherings[0]!.otherProjects).toEqual(['muller', 'Müller'])
  })

  it('keeps the gatherings without a project apart, upcoming and past', () => {
    const sections = projectSections({
      upcoming: [listed(1, '2027-03-20', '2027-03-20', []), listed(2, '2027-03-21', '2027-03-21', [1])],
      past: [listed(3, '2025-06-01', '2025-06-01', [], true)],
      projects: [project(1, 'Weihnachtsoratorium')],
    }, 'en')
    expect(ids(sections.upcomingWithoutProject)).toEqual([1])
    expect(ids(sections.pastWithoutProject)).toEqual([3])
  })

  it('files a past project in the year of its last day and keeps the order of the response', () => {
    const sections = projectSections({
      upcoming: [],
      past: [listed(1, '2025-12-30', '2026-01-02', [1], true), listed(2, '2025-12-30', '2026-01-02', [], true)],
      projects: [project(3, 'Sommer', true, '2026-07-01'), project(1, 'Neujahr', true, '2026-01-02'), project(2, 'Herbst', true, '2025-10-01')],
    }, 'en')
    expect(sections.pastProjects.map(({ year, groups }) => [year, groups.map((group) => group.project.name)])).toEqual([
      ['2026', ['Sommer', 'Neujahr']],
      ['2025', ['Herbst']],
    ])
    expect(sections.current).toEqual([])
  })

  it('shows a project without a gathering as a group without rows', () => {
    const sections = projectSections({ upcoming: [], past: [], projects: [project(1, 'Neu')] }, 'en')
    expect(sections.current).toEqual([{ project: project(1, 'Neu'), gatherings: [] }])
  })
})
