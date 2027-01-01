import { session } from './session.ts'
import { expect, test } from '../support/fixtures.ts'
import { linkInNewMail, mailsTo } from './mailpit.ts'

test.use({ locale: 'en-US' })

/** Signs the organizer in once and stores the session for the tests that act as the organizer without testing the sign-in. The server sends 3 sign-in links to one address in an hour, and this session and invitation.e2e.ts take two of them. */
test('sign the organizer in', async ({ page }) => {
  const before = await mailsTo('organizer@example.org')
  await page.goto('/sign-in')
  await page.getByLabel('Mail address').fill('organizer@example.org')
  await page.getByRole('button', { name: 'Send sign-in link' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check your inbox' })).toBeFocused()
  await page.goto(await linkInNewMail('sign-in', 'organizer@example.org', before))
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Gatherings' })).toBeVisible()
  await page.context().storageState({ path: session })
})
