import { expect, test } from '../support/fixtures.ts'
import { linkInNewMail } from './mailpit.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US', storageState: session })

const mail = 'ended-session@example.org'

test('sign-in link in a second tab opens the page on which the session ended', async ({ page, context }) => {
  const added = await page.request.post('/api/members', { data: { firstName: 'Clara', lastName: 'Schumann', mail, language: 'en' } })
  expect(added.status()).toBe(201)
  const { id } = (await added.json()) as { id: number }
  expect((await page.request.put(`/api/organizers/${id}`)).status()).toBe(204)
  await page.goto(`/members/${id}`)
  await page.getByLabel('Last name').fill('Wieck')
  await context.clearCookies()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
  const field = page.getByLabel('Mail address')
  await expect(field).toHaveAccessibleDescription(/Your last change is not saved\./)
  await field.fill(mail)
  await page.getByRole('button', { name: 'Send sign-in link' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check your inbox' })).toBeFocused()

  const secondTab = await context.newPage()
  await secondTab.goto(await linkInNewMail('sign-in', mail, new Set()))
  await secondTab.getByRole('button', { name: 'Sign in' }).click()
  await expect(secondTab).toHaveURL(new RegExp(`/members/${id}$`))
  await expect(secondTab.getByLabel('Last name')).toHaveValue('Schumann')
})
