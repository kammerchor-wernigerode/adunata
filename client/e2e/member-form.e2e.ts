import { expect, test } from './fixtures.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US', storageState: session })

test('organizer changes the name of a member and grants the role in one save', async ({ page }) => {
  const added = await page.request.post('/api/members', {
    data: { firstName: 'Clara', lastName: 'Wieck', mail: 'clara-wieck@example.org', language: 'en' },
  })
  expect(added.status()).toBe(201)
  const { id } = (await added.json()) as { id: number }

  await page.goto(`/members/${id}`)
  await page.getByLabel('Last name').fill('Schumann')
  await page.getByRole('checkbox', { name: 'Organizer' }).check()
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  await page.getByRole('searchbox', { name: 'Search by name or mail address' }).fill('clara-wieck@example.org')
  const row = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Clara Schumann' }) })
  await expect(row.getByText('Organizer', { exact: true })).toBeVisible()
})

test('a select stays closed while its form saves', async ({ page }) => {
  await page.route('**/api/members', async (route) => {
    if (route.request().method() === 'POST') return
    await route.fallback()
  })
  await page.goto('/members/new')
  await page.getByRole('button', { name: 'Save' }).click()
  const language = page.getByRole('combobox', { name: 'Language of mail' })
  await expect(language).toBeDisabled()
  const { x, y, width, height } = (await language.boundingBox())!
  await page.mouse.click(x + width / 2, y + height / 2)
  await expect(language).toHaveAttribute('aria-expanded', 'false')
})
