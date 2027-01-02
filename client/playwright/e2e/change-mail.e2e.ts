import { created, isoDay } from './data.ts'
import { expect, test } from '../support/fixtures.ts'
import { pickDay } from './pickDay.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US', timezoneId: 'Europe/Berlin', storageState: session })

test('moves a gathering after the question about the mail to its members', async ({ page }) => {
  const member = await created<{ id: number }>(
    page.request.post('/api/members', { data: { firstName: 'Louise', lastName: 'Farrenc', mail: 'louise-moved@example.org', language: 'en' } }),
  )
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Moved rehearsal', places: ['Wernigerode'], start: { date: isoDay(30) }, end: { date: isoDay(60) }, projectIds: [] } }),
  )
  await created(page.request.post(`/api/gatherings/${gathering.id}/invitations`, { data: { memberIds: [member.id] } }))

  await page.goto(`/gatherings/${gathering.id}/edit`)
  const moved = isoDay(33)
  await pickDay(page, 'First day', moved)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const question = page.getByRole('dialog', { name: 'Send a mail about the change?' })
  await expect(question).toContainText('The mail goes to one member in 5 minutes. Whoever gets a new link with the mail can no longer use the old one then.')
  await question.getByRole('button', { name: 'Save and send mail' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Moved rehearsal' })).toBeVisible()
  const stored = (await (await page.request.get(`/api/gatherings/${gathering.id}`)).json()) as { start: { date: string } }
  expect(stored.start.date).toBe(moved)
  const firstDayOnPage = page.getByRole('main').locator('[data-slot="day"] b').first()
  await expect(firstDayOnPage).toHaveText(String(Number(moved.slice(-2))))
})

test('clears the mark of places that are not fixed yet after the question about the mail', async ({ page }) => {
  const member = await created<{ id: number }>(
    page.request.post('/api/members', { data: { firstName: 'Clara', lastName: 'Schumann', mail: 'clara-marked@example.org', language: 'en' } }),
  )
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', {
      data: { title: 'Marked rehearsal', places: ['Harz'], placesProbable: true, start: { date: isoDay(30) }, end: { date: isoDay(32) }, projectIds: [] },
    }),
  )
  await created(page.request.post(`/api/gatherings/${gathering.id}/invitations`, { data: { memberIds: [member.id] } }))

  await page.goto(`/gatherings/${gathering.id}`)
  await expect(page.getByText(/, probably Harz$/)).toBeVisible()
  await page.goto(`/gatherings/${gathering.id}/edit`)
  const mark = page.getByRole('checkbox', { name: 'Not fixed yet: places' })
  await expect(mark).toBeChecked()
  await mark.click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const question = page.getByRole('dialog', { name: 'Send a mail about the change?' })
  await expect(question).toBeVisible()
  await question.getByRole('button', { name: 'Save and send mail' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Marked rehearsal' })).toBeVisible()
  await expect(page.getByText(/^Harz, /)).toBeVisible()
  await expect(page.getByText(/probably/i)).toHaveCount(0)
})
