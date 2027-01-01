import { randomBytes } from 'node:crypto'
import { created } from './data.ts'
import type { Page } from '../support/fixtures.ts'

export type Member = { id: number; firstName: string; lastName: string; mail: string }

export async function namedMembers(page: Page, lastNames: string[]): Promise<Member[]> {
  const tag = randomBytes(6).toString('hex')
  const members: Member[] = []
  for (const [index, lastName] of lastNames.entries()) {
    const data = { firstName: `Noted${index}${tag}`, lastName, mail: `noted-${index}-${tag}@example.org`, language: 'en', sectionId: null }
    members.push(await created<Member>(page.request.post('/api/members', { data })))
  }
  return members
}
