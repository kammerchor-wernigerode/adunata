import { readFile } from 'node:fs/promises'
import { created, isoDay } from './data.ts'
import { expect, test, type Page } from '../support/fixtures.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US' })

test.describe('download of the overview from the server', () => {
  test.use({ storageState: session })

  async function openGathering(page: Page, title: string, firstName: string): Promise<string> {
    const day = isoDay(40)
    const member = await created<{ id: number }>(
      page.request.post('/api/members', { data: { firstName, lastName: 'Download', mail: `${firstName.toLowerCase()}-download@example.org`, language: 'en' } }),
    )
    const { id } = await created<{ id: number }>(
      page.request.post('/api/gatherings', { data: { title, places: ['Wernigerode'], start: { date: day }, end: { date: day }, projectIds: [] } }),
    )
    expect((await page.request.post(`/api/gatherings/${id}/invitations`, { data: { memberIds: [member.id] } })).ok()).toBe(true)
    await page.goto(`/gatherings/${id}`)
    await expect(page.getByRole('link', { name: `${firstName} Download` })).toBeVisible()
    return day
  }

  test('saves the file with its byte order mark under the name with an umlaut', async ({ page }) => {
    const day = await openGathering(page, 'Probe Süd', 'Frieda')
    const downloading = page.waitForEvent('download')
    await page.getByRole('link', { name: 'Download CSV' }).click()
    const download = await downloading
    expect(download.suggestedFilename()).toBe(`Probe Süd ${day}.csv`)
    const content = await readFile(await download.path())
    expect([...content.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
  })

  test('opens the sign-in page after the session has ended', async ({ page, context }) => {
    await openGathering(page, 'Probe Nord', 'Gerda')
    await context.clearCookies()
    await page.getByRole('link', { name: 'Download CSV' }).click()
    await expect(page).toHaveURL(/\/sign-in$/)
  })
})
