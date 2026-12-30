import { afterEach, describe, expect, it, vi } from 'vitest'
import { calendarFile, createProject, currentSession, listMembers, readSettings, signIn } from './generated/api'
import { onSignedOutAnswer } from './organizerRequest'

function answering(status: number, body = '', type = 'application/json') {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(body, { status, headers: { 'Content-Type': type } })))
  const reports: { write: boolean }[] = []
  onSignedOutAnswer((refused) => reports.push(refused))
  return reports
}

afterEach(() => {
  vi.unstubAllGlobals()
  onSignedOutAnswer(() => {})
})

describe('answer 401 outside of a query', () => {
  it('reports a write before its caller sees the answer', async () => {
    const reports = answering(401)
    expect((await createProject({ name: 'Passion', description: null })).status).toBe(401)
    expect(reports).toEqual([{ write: true }])
  })

  it('reports a direct read as no write', async () => {
    const reports = answering(401)
    await readSettings()
    expect(reports).toEqual([{ write: false }])
  })

  it('leaves a query to the query cache, which knows whether its link was pressed', async () => {
    const reports = answering(401)
    const { signal } = new AbortController()
    await listMembers({ signal })
    await currentSession({ signal })
    expect(reports).toEqual([])
  })

  it('takes an invalid sign-in link for no ended session', async () => {
    const reports = answering(401)
    await signIn()
    expect(reports).toEqual([])
  })

  it('reports no other failure', async () => {
    const reports = answering(500, '"k3Jx9QmT2vLp7RaB"')
    expect((await createProject({ name: 'Passion', description: null })).data).toBe('k3Jx9QmT2vLp7RaB')
    expect(reports).toEqual([])
  })
})

describe('page of a proxy instead of an answer', () => {
  it.each([404, 429])('keeps status %i of a calendar download, whose text depends on it', async (status) => {
    answering(status, '<h1>Not here</h1>', 'text/html')
    expect((await calendarFile()).status).toBe(status)
  })

  it('is no usable answer to a save', async () => {
    answering(404, '<h1>Not here</h1>', 'text/html')
    await expect(createProject({ name: 'Passion', description: null })).rejects.toThrow(SyntaxError)
  })
})

describe('answer to a calendar download', () => {
  it('is the file as text', async () => {
    answering(200, 'BEGIN:VCALENDAR', 'text/calendar;charset=utf-8')
    expect((await calendarFile()).data).toBe('BEGIN:VCALENDAR')
  })

  it('is the identifier of an error without its quotes', async () => {
    answering(500, '"k3Jx9QmT2vLp7RaB"')
    expect((await calendarFile()).data).toBe('k3Jx9QmT2vLp7RaB')
  })
})
