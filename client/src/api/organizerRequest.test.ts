import { afterEach, describe, expect, it, vi } from 'vitest'
import { createProject, currentSession, listMembers, readSettings, signIn } from './generated/api'
import { onSignedOutAnswer } from './organizerRequest'

function answering(status: number, body = '') {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(body, { status })))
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
