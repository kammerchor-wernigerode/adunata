/// <reference lib="dom" />
import { randomBytes } from 'node:crypto'
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { expectButtonsInView, hiddenHeight, nameWithFixedWidth, openQuestion, setRoomOfList, untilSizesAreHandled } from './invite-again-question.ts'
import { linkInNewMail, mailsTo } from './mailpit.ts'
import { type Member, namedMembers } from './members.ts'
import { expectAccessible, expectToFit, resize } from '../support/pageChecks.ts'
import { session } from './session.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US', storageState: session })

async function expectWholeIn(checkbox: Locator, name: string, container = 'ul'): Promise<void> {
  const room = await checkbox.evaluate((element, selector) => {
    const { outlineWidth, outlineOffset } = getComputedStyle(element)
    const mark = Number.parseFloat(outlineWidth) + Number.parseFloat(outlineOffset)
    const box = element.getBoundingClientRect()
    const frame = element.closest(selector)!.getBoundingClientRect()
    return { mark, least: Math.min(box.left - frame.left, frame.right - box.right, box.top - frame.top, frame.bottom - box.bottom) }
  }, container)
  expect(room.mark, `width of the focus mark of the ${name}`).toBeGreaterThan(0)
  expect(room.least, `room around the ${name}`).toBeGreaterThanOrEqual(room.mark)
}

function roomBelowLastRow(list: Locator): Promise<number> {
  return list.evaluate((element) => element.getBoundingClientRect().bottom - element.lastElementChild!.getBoundingClientRect().bottom)
}

test('buttons of the question stay in view and the focused checkbox shows whole with 60 asked members', async ({ page }) => {
  test.slow()
  const members = await namedMembers(page, ['L'.repeat(100), ...Array.from({ length: 59 }, (_, index) => `Zander ${index}`)])
  const dialog = await openQuestion(page, randomBytes(6).toString('hex').padEnd(100, 'P'), members)
  const last = dialog.getByRole('checkbox').last()

  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ] as const) {
    const at = `at ${width} × ${height} px`
    await page.setViewportSize({ width, height })
    await untilSettled(page)
    await dialog.getByRole('checkbox').first().focus()
    await expectButtonsInView(dialog, `before scrolling ${at}`)
    await expect(last).not.toBeInViewport()
    for (let step = 1; step < members.length; step += 1) await page.keyboard.press('Tab')
    await expect(last).toBeFocused()
    await expectWholeIn(last, `last checkbox ${at}`)
    await expectButtonsInView(dialog, `after scrolling ${at}`)
  }

  await expectToFit(page, 'dialog "Invite asked members again?"', dialog, dialog.getByRole('list'), dialog.getByText('L'.repeat(100)), dialog.getByText('P'.repeat(80)))
  await expectAccessible(page, 'dialog "Invite asked members again?"')
})

test('list of two asked members with long names scrolls instead of the question on a small screen', async ({ page }) => {
  const names = ['L'.repeat(100), 'N'.repeat(100)] as const
  const members = await namedMembers(page, [...names])
  await page.setViewportSize({ width: 320, height: 568 })
  const dialog = await openQuestion(page, `Vorhaben ${randomBytes(6).toString('hex')}`, members)
  const list = dialog.getByRole('list')
  const title = dialog.getByRole('heading', { name: 'Invite asked members again?' })
  const last = dialog.getByRole('checkbox').last()
  await untilSettled(page)

  expect(await hiddenHeight(dialog), 'height that the dialog hides').toBe(0)
  expect(await hiddenHeight(list), 'height that the list hides').toBeGreaterThan(0)
  await expect(title).toBeInViewport({ ratio: 1 })
  await expectButtonsInView(dialog, 'before scrolling')

  await page.keyboard.press('Shift+Tab')
  await expect(last).toBeFocused()
  await expectWholeIn(last, 'second checkbox')
  await list.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  expect(Math.abs(await roomBelowLastRow(list)), 'distance of the last row from the end of the scrolled list').toBeLessThan(1)
  await expect(title).toBeInViewport({ ratio: 1 })
  await expectButtonsInView(dialog, 'after scrolling')

  await expectToFit(page, 'dialog "Invite asked members again?"', dialog, list, ...names.map((name) => dialog.getByText(name)))
})

test('list of asked members stays readable where enlarged text leaves no room for it', async ({ page }) => {
  for (const names of [['L'.repeat(100)], ['Adler', 'Zander'], ['L'.repeat(100), 'N'.repeat(100)], ['L'.repeat(100), 'N'.repeat(100), 'Zander']]) {
    const dialog = await openQuestion(page, randomBytes(6).toString('hex').padEnd(100, 'P'), await namedMembers(page, names))
    const list = dialog.getByRole('list')
    const members = `with ${names.length} members`
    await resize(page, 390, '200%')
    expect(await hiddenHeight(dialog), `height that the dialog hides ${members}`).toBeGreaterThan(0)
    if (names.length <= 2) await expect.poll(() => hiddenHeight(list), `height that the list hides ${members}`).toBe(0)
    else {
      expect(await list.evaluate((element) => element.clientHeight), `height of the list ${members}`).toBe(8 * 32)
      expect(await hiddenHeight(list), `height that the list hides ${members}`).toBeGreaterThan(0)
    }

    for (let index = names.length - 1; index >= 0; index -= 1) {
      const checkbox = dialog.getByRole('checkbox').nth(index)
      await page.keyboard.press('Shift+Tab')
      await expect(checkbox).toBeFocused()
      await expect(checkbox).toBeInViewport({ ratio: 1 })
      await expectWholeIn(checkbox, `checkbox ${index + 1} ${members}`)
    }

    await resize(page, 390, '')
    await expect.poll(() => hiddenHeight(dialog), `height that the dialog hides ${members} after the text is small again`).toBe(0)
  }
})

test('list of two asked members scrolls while it has room and shows whole rows without room', async ({ page }) => {
  const names = ['L'.repeat(100), 'N'.repeat(100)] as const
  const members = await namedMembers(page, [...names])
  await page.setViewportSize({ width: 320, height: 568 })
  const dialog = await openQuestion(page, `Vorhaben ${randomBytes(6).toString('hex')}`, members)
  const list = dialog.getByRole('list')
  const last = dialog.getByRole('checkbox').last()
  await untilSettled(page)
  const room = await list.evaluate((element) => element.clientHeight)
  const windowWithRoom = (height: number) => ({ width: 320, height: 568 - room + height })

  await page.setViewportSize(windowWithRoom(100))
  await expect.poll(() => list.evaluate((element) => element.clientHeight), 'height of the list in the low window').toBe(100)
  expect(await list.evaluate((element) => element.firstElementChild!.clientHeight), 'height of the first row').toBeGreaterThan(100)
  expect(await hiddenHeight(dialog), 'height that the dialog hides in the low window').toBe(0)
  await page.keyboard.press('Shift+Tab')
  await expect(last).toBeFocused()
  await expectWholeIn(last, 'second checkbox in the low window')

  await page.setViewportSize(windowWithRoom(30))
  await expect.poll(() => hiddenHeight(list), 'height that the list hides without room').toBe(0)
  expect(await hiddenHeight(dialog), 'height that the dialog hides without room').toBeGreaterThan(0)
  await expectWholeIn(last, 'second checkbox without room', '[role="dialog"]')

  await page.setViewportSize(windowWithRoom(100))
  await expect.poll(() => hiddenHeight(dialog), 'height that the dialog hides with room again').toBe(0)
  expect(await hiddenHeight(list), 'height that the list hides with room again').toBeGreaterThan(0)
  await expectWholeIn(last, 'second checkbox with room again')
})

test('question without a failure stays at its title, or at a button with keyboard focus, when the list loses its room', async ({ page }) => {
  const members = await namedMembers(page, ['L'.repeat(100), 'N'.repeat(100)])
  await page.setViewportSize({ width: 320, height: 568 })
  const dialog = await openQuestion(page, `Vorhaben ${randomBytes(6).toString('hex')}`, members)
  const list = dialog.getByRole('list')
  await untilSettled(page)
  const room = await list.evaluate((element) => element.clientHeight)

  await page.setViewportSize({ width: 320, height: 568 - room + 30 })
  await expect.poll(() => hiddenHeight(list), 'height that the list hides without room').toBe(0)
  await expect(dialog.getByRole('heading', { name: 'Invite asked members again?' })).toBeInViewport({ ratio: 1 })

  await page.setViewportSize({ width: 320, height: 568 })
  await expect.poll(() => hiddenHeight(dialog), 'height that the dialog hides with room again').toBe(0)
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Back' })).toBeFocused()
  await page.setViewportSize({ width: 320, height: 568 - room + 30 })
  await expect.poll(() => hiddenHeight(list), 'height that the list hides without room and with keyboard focus').toBe(0)
  await expectButtonsInView(dialog, 'after the list lost its room')
})

for (const { roomBefore, when } of [
  { roomBefore: 60, when: 'takes the last room of the list' },
  { roomBefore: 30, when: 'appears while the list has no room' },
]) test(`failed sending keeps its message and the buttons in view when the message ${when}`, async ({ page }) => {
  const members = await namedMembers(page, ['L'.repeat(100), 'N'.repeat(100)])
  await page.setViewportSize({ width: 320, height: 568 })
  const dialog = await openQuestion(page, `Vorhaben ${randomBytes(6).toString('hex')}`, members)
  const list = dialog.getByRole('list')
  await untilSettled(page)
  const room = await list.evaluate((element) => element.clientHeight)
  await page.setViewportSize({ width: 320, height: 568 - room + roomBefore })
  await expect.poll(async () => (await hiddenHeight(list)) > 0, 'list scrolls before the failure').toBe(roomBefore === 60)
  await page.route('**/api/projects/*/invitations', (route) => route.abort())
  await dialog.getByRole('button', { name: 'Invite again' }).click()

  await expect(dialog.getByRole('alert')).not.toBeEmpty()
  await expect.poll(() => hiddenHeight(dialog), 'height that the dialog hides').toBeGreaterThan(0)
  expect(await hiddenHeight(list), 'height that the list hides').toBe(0)
  await expect(dialog.getByRole('alert')).toBeInViewport({ ratio: 1 })
  await expectButtonsInView(dialog, 'after the failure')
})

async function failedQuestionWithoutRoom(page: Page, width: number, projectName: string): Promise<Locator> {
  const members = await namedMembers(page, ['L'.repeat(100), 'N'.repeat(100)])
  await page.setViewportSize({ width, height: 568 })
  const dialog = await openQuestion(page, projectName, members)
  await setRoomOfList(page, dialog, 30)
  await expect.poll(() => hiddenHeight(dialog.getByRole('list')), 'height that the list hides without room').toBe(0)
  await page.route('**/api/projects/*/invitations', (route) => route.abort())
  await dialog.getByRole('button', { name: 'Invite again' }).click()
  await expect(dialog.getByRole('alert')).not.toBeEmpty()
  await untilSizesAreHandled(page)
  return dialog
}

test('question stays at the checkbox that was pressed without focus after a failed sending', async ({ page }) => {
  const dialog = await failedQuestionWithoutRoom(page, 360, nameWithFixedWidth('Konzert', 6))
  const question = dialog.getByText('members receive another invitation')
  const heightBefore = (await question.boundingBox())!.height
  const first = dialog.getByRole('checkbox').first()
  await dialog.evaluate((element) => element.scrollTo(0, 0))
  await first.evaluate((element) => element.addEventListener('mousedown', (event) => event.preventDefault()))
  await first.click()

  await expect(first).not.toBeChecked()
  await expect(first).not.toBeFocused()
  await untilSizesAreHandled(page)
  expect((await dialog.getByText('One member receives another invitation').boundingBox())!.height, 'height of the question').not.toBe(heightBefore)
  expect(await hiddenHeight(dialog.getByRole('list')), 'height that the list hides').toBe(0)
  await expect(first).toBeInViewport({ ratio: 1 })
})

test('question stays at its title when the window changes after a failed sending', async ({ page }) => {
  const dialog = await failedQuestionWithoutRoom(page, 320, `Vorhaben ${randomBytes(6).toString('hex')}`)
  await dialog.evaluate((element) => element.scrollTo(0, 0))
  const { width, height } = page.viewportSize()!
  for (const change of [-20, 20]) {
    await page.setViewportSize({ width, height: height + change })
    await untilSizesAreHandled(page)
    expect(await hiddenHeight(dialog.getByRole('list')), `height that the list hides after ${change} px`).toBe(0)
    await expect(dialog.getByRole('heading', { name: 'Invite asked members again?' }), `title after ${change} px`).toBeInViewport({ ratio: 1 })
  }
})

test('question shows the message of a failed sending from its first line where message and buttons do not fit', async ({ page }) => {
  const dialog = await openQuestion(page, `Vorhaben ${randomBytes(6).toString('hex')}`, await namedMembers(page, ['Adler', 'Zander']))
  await page.setViewportSize({ width: 320, height: 200 })
  await untilSettled(page)
  await page.route('**/api/projects/*/invitations', (route) => route.abort())
  const send = dialog.getByRole('button', { name: 'Invite again' })

  for (const [way, start] of [
    ['the pointer', () => send.click()],
    ['Enter', () => send.press('Enter')],
  ] as const) {
    const failed = page.waitForEvent('requestfailed')
    await start()
    await failed
    await expect(dialog.getByRole('alert')).not.toBeEmpty()
    await untilSizesAreHandled(page)
    const { top, rest, height } = await dialog.evaluate((element) => {
      const frame = element.getBoundingClientRect()
      const message = element.querySelector('[role="alert"]')!.getBoundingClientRect()
      const buttons = element.querySelector('[data-slot="dialog-footer"]')!.getBoundingClientRect()
      return { top: message.top - frame.top - element.clientTop, rest: buttons.bottom - message.top, height: element.clientHeight }
    })
    expect(rest, `height of message and buttons after a send with ${way}`).toBeGreaterThan(height)
    expect(Math.abs(top), `distance of the message from the top of the dialog after a send with ${way}`).toBeLessThanOrEqual(1)
    await dialog.evaluate((element) => element.scrollTo(0, element.scrollHeight))
    await expectButtonsInView(dialog, `after scrolling on from the message of a send with ${way}`)
  }
})

test('question shows the message of a second failed sending that follows before the next frame', async ({ page }) => {
  const dialog = await openQuestion(page, `Vorhaben ${randomBytes(6).toString('hex')}`, await namedMembers(page, ['Adler', 'Zander']))
  await page.setViewportSize({ width: 320, height: 200 })
  await untilSettled(page)
  await page.evaluate(() => {
    window.fetch = () => Promise.reject(new TypeError('offline'))
  })
  const alert = dialog.getByRole('alert')
  const send = dialog.getByRole('button', { name: 'Invite again' })
  const distanceFromTop = () => dialog.evaluate((element) => Math.abs(element.querySelector('[role="alert"]')!.getBoundingClientRect().top - element.getBoundingClientRect().top - element.clientTop))
  await send.click()
  await expect(alert).not.toBeEmpty()
  await untilSizesAreHandled(page)
  const firstMessage = await alert.locator('> *').elementHandle()
  await dialog.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  expect(await distanceFromTop(), 'distance of the first message from the top of the dialog after scrolling on').toBeGreaterThan(1)

  await send.press('Enter')
  await expect.poll(() => firstMessage.evaluate((element) => element.isConnected), 'first message is still shown').toBe(false)
  await expect(alert).not.toBeEmpty()
  await untilSizesAreHandled(page)
  expect(await distanceFromTop(), 'distance of the second message from the top of the dialog').toBeLessThanOrEqual(1)

  await send.blur()
  await dialog.evaluate((element) => element.scrollTo(0, 0))
  await page.setViewportSize({ width: 320, height: 190 })
  await untilSizesAreHandled(page)
  expect(await dialog.evaluate((element) => element.scrollTop), 'scroll position after a later change of the window').toBe(0)
})

test('short list of asked members leaves no empty room below its last row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const names of [['Adler'], ['Adler', 'Zander']]) {
    const dialog = await openQuestion(page, `Vorhaben ${randomBytes(6).toString('hex')}`, await namedMembers(page, names))
    const list = dialog.getByRole('list')
    await untilSettled(page)
    const members = `with ${names.length} members`
    expect(Math.abs(await roomBelowLastRow(list)), `room below the last row ${members}`).toBeLessThan(1)
    expect(await hiddenHeight(list), `height that the list hides ${members}`).toBe(0)
  }
})

test('organizer invites two of three asked members again', async ({ page }) => {
  const members = (await namedMembers(page, ['Adler', 'Grün', 'Zander'])) as [Member, Member, Member]
  const [mia, left, ben] = members
  const projectName = `Vorhaben ${randomBytes(6).toString('hex')}`
  const dialog = await openQuestion(page, projectName, members)
  for (const member of [mia, ben]) await linkInNewMail('project', member.mail, new Set())
  const linkOfLeft = await linkInNewMail('project', left.mail, new Set())
  const before = new Map(await Promise.all(members.map(async (member) => [member.id, await mailsTo(member.mail)] as const)))

  await dialog.getByRole('checkbox', { name: new RegExp(left.firstName) }).click()
  await dialog.getByRole('button', { name: 'Invite again' }).click()
  await expect(page.locator('[data-slot="alert"]', { hasText: '2 members invited.' })).toBeFocused()

  for (const member of [mia, ben]) {
    await linkInNewMail('project', member.mail, before.get(member.id)!)
    expect((await mailsTo(member.mail)).size, `mails to ${member.lastName}`).toBe(2)
  }
  expect((await mailsTo(left.mail)).size, 'mails to the member without a tick').toBe(1)
  await page.goto(linkOfLeft)
  await expect(page.getByRole('heading', { level: 1, name: projectName })).toBeVisible()
})
