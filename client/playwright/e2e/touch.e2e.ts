import { AxeBuilder } from '@axe-core/playwright'
import { created, isoDay } from './data.ts'
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { linkInNewMail, mailsTo } from './mailpit.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US', storageState: session, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

async function expectDaysInsideForm(page: Page, days: Locator[]) {
  await page.evaluate(() => document.fonts.ready)
  for (const fontSize of ['100%', '200%']) {
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size
    }, fontSize)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `page scrolls only vertically at ${fontSize}`).toBe(true)
    for (const day of days) {
      expect(
        await day.evaluate((element) => {
          const [field, form] = [element.getBoundingClientRect(), element.closest('form')!.getBoundingClientRect()]
          return field.left >= form.left && field.right <= form.right
        }),
        `day inside its form at ${fontSize}`,
      ).toBe(true)
    }
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([])
}

test('form of a gathering takes its days from native fields on a phone', async ({ page }) => {
  await page.goto('/gatherings/new')
  await page.getByLabel('Title').fill('Touch gathering')
  await page.getByRole('combobox', { name: 'Places' }).fill('Wernigerode')
  const [firstDay, lastDay, deadline] = [page.getByLabel('First day', { exact: true }), page.getByLabel('Last day', { exact: true }), page.getByLabel('Last day to answer')]
  await firstDay.fill(isoDay(40))
  await lastDay.fill(isoDay(42))
  await deadline.fill(isoDay(40))
  await expect(page.getByText(/^Choose a day up to /)).toBeVisible()
  await expect(deadline).toHaveValue(isoDay(40))
  await expectDaysInsideForm(page, [firstDay, lastDay, deadline])
  await deadline.fill(isoDay(30))
  await expect(page.getByLabel('Number of days or weeks')).toHaveValue('10')
  const saved = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/api/gatherings'))
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  expect((await saved).postDataJSON()).toMatchObject({ start: { date: isoDay(40) }, end: { date: isoDay(42) }, responseDeadlineDays: 10 })
  await expect(page.getByRole('heading', { level: 1, name: 'Touch gathering' })).toBeVisible()
})

test('form of a response takes its days from native fields on a phone', async ({ page }) => {
  const address = 'touch@example.org'
  const member = await created<{ id: number }>(page.request.post('/api/members', { data: { firstName: 'Touch', lastName: 'Member', mail: address, language: 'en' } }))
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Touch response', places: ['Wernigerode'], start: { date: isoDay(50) }, end: { date: isoDay(52) }, projectIds: [] } }),
  )
  const before = await mailsTo(address)
  await created(page.request.post(`/api/gatherings/${gathering.id}/invitations`, { data: { memberIds: [member.id] } }))
  await page.goto(await linkInNewMail('invitation', address, before))
  await page.getByRole('radio', { name: 'Yes' }).tap()
  await page.getByRole('radio', { name: /^Only part of the time/ }).tap()
  const [arrival, departure] = [page.getByLabel('Day of arrival'), page.getByLabel('Day of departure')]
  await expect(arrival).toHaveAttribute('min', isoDay(50))
  await expect(arrival).toHaveAttribute('max', isoDay(52))
  await arrival.fill(isoDay(60))
  await page.getByRole('radio', { name: 'Neither' }).tap()
  await page.getByRole('radio', { name: 'No car' }).tap()
  await page.getByRole('button', { name: 'Save response' }).tap()
  await expect(arrival).toBeFocused()
  await expect(arrival).toHaveAccessibleDescription(/^Choose a day from /)
  await expectDaysInsideForm(page, [arrival, departure])
  await arrival.fill(isoDay(51))
  await page.getByRole('button', { name: 'Save response' }).tap()
  await expect(page.getByRole('heading', { name: 'Response saved' })).toBeVisible()
})
