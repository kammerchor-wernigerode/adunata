/// <reference lib="dom" />
import { created, isoDay } from './data.ts'
import { expectFill, tokenColour } from '../support/fill.ts'
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { session } from './session.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US', storageState: session })

const sizes = [
  [320, '100%'],
  [390, '200%'],
] as const

const longWord = 'W'.repeat(100)

function newMember(page: Page, firstName: string, lastName: string) {
  return created<{ id: number }>(
    page.request.post('/api/members', { data: { firstName, lastName, mail: `${firstName.toLowerCase()}-question@example.org`, language: 'en' } }),
  )
}

async function memberIds(page: Page) {
  const members = await created<{ id: number }[]>(page.request.get('/api/members'))
  return members.map((member) => member.id)
}

async function view(page: Page, width: number, textSize: string) {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, textSize)
  await untilSettled(page)
}

async function openQuestion(page: Page, label: string): Promise<Locator> {
  await page.getByRole('button', { name: label }).click()
  const question = page.getByRole('alertdialog')
  await expect(question).toBeVisible()
  return question
}

function fitsItsWidth(element: Locator) {
  return element.evaluate((box) => box.scrollWidth <= box.clientWidth)
}

async function expectWholeQuestion(page: Page, question: Locator, what: string) {
  expect(await fitsItsWidth(question), `${what}: question scrolls only vertically`).toBe(true)
  expect(await fitsItsWidth(page.locator('html')), `${what}: page scrolls only vertically`).toBe(true)
  expect(await fitsItsWidth(question.getByRole('heading')), `${what}: whole title`).toBe(true)
  const buttons = await question.getByRole('button').all()
  expect(buttons, `${what}: buttons`).toHaveLength(2)
  for (const button of buttons) {
    await button.scrollIntoViewIfNeeded()
    await expect(button, `${what}: whole button in reach`).toBeInViewport({ ratio: 1 })
    expect(await fitsItsWidth(button), `${what}: whole label`).toBe(true)
  }
}

test('deletion of a member asks with the focus on "Back" and leads to the alert on the list', async ({ page }) => {
  const { id } = await newMember(page, 'Asked', 'First')
  await page.goto(`/members/${id}`)
  const trigger = page.getByRole('button', { name: 'Delete member' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const question = page.getByRole('alertdialog', { name: 'Delete Asked First?' })
  await expect(question.getByRole('button', { name: 'Back' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(question).toBeHidden()
  await expect(trigger).toBeFocused()
  expect(await memberIds(page), 'member stays after "Back"').toContain(id)

  await trigger.click()
  await page.mouse.click(5, 5)
  await expect(question).toBeVisible()
  await question.getByRole('button', { name: 'Delete member' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Members' })).toBeVisible()
  await expect(page.locator('[data-slot="alert"]', { hasText: 'Asked First was deleted.' })).toBeFocused()
  expect(await memberIds(page), 'member is gone').not.toContain(id)
})

test('cancellation of a gathering moves the focus to "Cancelled"', async ({ page }) => {
  const { id } = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Absage', places: ['Wernigerode'], start: { date: isoDay(40) }, end: { date: isoDay(40) }, projectIds: [] } }),
  )
  await page.goto(`/gatherings/${id}`)
  const question = await openQuestion(page, 'Cancel gathering')
  await question.getByRole('button', { name: 'Cancel gathering' }).click()
  await expect(page.getByText('Cancelled', { exact: true })).toBeFocused()
  await expect(question).toBeHidden()
})

test('confirming button carries the error colour and both buttons keep their edge in forced colours', async ({ page }) => {
  const { id } = await newMember(page, 'Coloured', 'Button')
  await page.goto(`/members/${id}`)
  const question = await openQuestion(page, 'Delete member')
  const confirming = question.getByRole('button', { name: 'Delete member' })
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await question.getByRole('button', { name: 'Back' }).hover()
    await expectFill(confirming, await tokenColour(page, '--destructive'), `confirming button at rest in ${colorScheme} mode`)
    await expect(confirming).toHaveCSS('color', await tokenColour(page, '--primary-foreground'))
    await confirming.hover()
    await expectFill(confirming, await tokenColour(page, '--destructive-hover'), `confirming button on hover in ${colorScheme} mode`)
  }
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'active' })
  for (const button of await question.getByRole('button').all()) {
    await expect(button, 'visible edge in forced colours').not.toHaveCSS('border-top-color', /, 0\)$/)
    const look = await button.evaluate((element) => {
      const { borderTopWidth, borderTopColor, backgroundColor, color } = getComputedStyle(element)
      return { borderTopWidth, edgeStandsOut: borderTopColor !== backgroundColor, labelStandsOut: color !== backgroundColor }
    })
    expect(look, 'button in forced colours').toEqual({ borderTopWidth: '1px', edgeStandsOut: true, labelStandsOut: true })
  }
})

test('question shows a name of 100 characters whole on a narrow screen and with enlarged text', async ({ page }) => {
  const day = isoDay(41)
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: longWord, places: ['Wernigerode'], start: { date: day }, end: { date: day }, projectIds: [] } }),
  )
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: `Q${longWord.slice(1)}` } }))
  const member = await newMember(page, 'Long', longWord)
  await page.route('**/api/sections', (route) => route.fulfill({ json: [{ id: 1, name: longWord }] }))
  for (const [path, label] of [
    [`/gatherings/${gathering.id}`, 'Delete gathering'],
    [`/projects/${project.id}/edit`, 'Delete project'],
    ['/settings/sections/1', 'Delete section'],
    [`/members/${member.id}`, 'Delete member'],
  ] as const) {
    await page.goto(path)
    const question = await openQuestion(page, label)
    for (const [width, textSize] of sizes) {
      await view(page, width, textSize)
      await expectWholeQuestion(page, question, `"${label}" at ${width} px with text at ${textSize}`)
    }
  }
})

test('question before a mail carries the primary colour and shows a name of 100 characters whole', async ({ page }) => {
  const day = isoDay(42)
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Mail question', places: ['Wernigerode'], start: { date: day }, end: { date: day }, projectIds: [] } }),
  )
  const member = await newMember(page, 'Mailed', longWord)
  await created(page.request.post(`/api/gatherings/${gathering.id}/invitations`, { data: { memberIds: [member.id] } }))
  const invitations = await created<{ id: number }[]>(page.request.get(`/api/gatherings/${gathering.id}/invitations`))
  await page.goto(`/gatherings/${gathering.id}/invitations/${invitations[0]!.id}`)
  const question = await openQuestion(page, 'Send invitation')
  await expect(question).toContainText('The mail holds a new link. The old link stops working then.')
  await question.getByRole('button', { name: 'Back' }).hover()
  await expectFill(question.getByRole('button', { name: 'Send invitation' }), await tokenColour(page, '--primary'), 'confirming button before a mail')
  for (const [width, textSize] of sizes) {
    await view(page, width, textSize)
    await expectWholeQuestion(page, question, `"Send invitation" at ${width} px with text at ${textSize}`)
  }
})

test('question wraps the long German label of a removal with enlarged text', async ({ page }) => {
  const member = await newMember(page, 'Deutsch', 'Lang')
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: 'Lange Beschriftung' } }))
  await created(page.request.post(`/api/projects/${project.id}/line-up`, { data: { memberIds: [member.id] } }))
  await page.addInitScript(() => localStorage.setItem('adunata.locale', 'de'))
  await page.goto(`/projects/${project.id}/members/${member.id}`)
  const question = await openQuestion(page, 'Aus den Mitwirkenden nehmen')
  await view(page, 390, '200%')
  await expectWholeQuestion(page, question, 'removal in German')
})
