/// <reference lib="dom" />
import { expect, test } from '../support/fixtures.ts'
import { expectButtonsInView, hiddenHeight, nameWithFixedWidth, openQuestion, setRoomOfList, untilSizesAreHandled } from './invite-again-question.ts'
import { namedMembers } from './members.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US', storageState: session, launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--disable-features=OverlayScrollbar'] } })

test('same part of the question scrolls in a window of the same size after the window was lower', async ({ page }) => {
  const members = await namedMembers(page, ['L'.repeat(100), 'N'.repeat(100)])
  await page.setViewportSize({ width: 320, height: 568 })
  const dialog = await openQuestion(page, nameWithFixedWidth('Musik im Advent', 12), members)
  const list = dialog.getByRole('list')
  const scrollingPart = async () => ({ list: (await hiddenHeight(list)) > 0, dialog: (await hiddenHeight(dialog)) > 0 })
  await setRoomOfList(page, dialog, 100)
  await untilSizesAreHandled(page)
  const heightWithRoom100 = page.viewportSize()!.height
  const { wide, narrow } = await dialog.evaluate((element: HTMLElement) => {
    const rows = element.querySelector('ul')!
    const question = element.querySelector<HTMLElement>('[data-slot="dialog-description"]')!
    const style = getComputedStyle(element)
    const width = element.offsetWidth - 2 * element.clientLeft - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const heightAt = (pixels: number) => {
      question.style.width = `${pixels}px`
      const height = question.offsetHeight
      question.style.width = ''
      return height
    }
    return { wide: heightAt(width), narrow: heightAt(width - (rows.offsetWidth - rows.clientWidth)) }
  })
  expect(narrow, 'height of the question beside a scroll bar').toBeGreaterThan(wide)

  for (const [room, expected] of [
    [34, { list: false, dialog: true }],
    [52, { list: true, dialog: false }],
    [60, { list: true, dialog: false }],
  ] as const) {
    const at = `in the window with ${room} px for the list`
    const size = { width: 320, height: heightWithRoom100 - 100 + room }
    await dialog.getByRole('button', { name: 'Back' }).click()
    await expect(dialog).toBeHidden()
    await page.setViewportSize(size)
    await page.getByRole('button', { name: 'Invite again' }).click()
    await expect(dialog).toBeVisible()
    await untilSizesAreHandled(page)
    expect(await scrollingPart(), `part that scrolls when the dialog opens ${at}`).toEqual(expected)

    await page.setViewportSize({ ...size, height: size.height - 60 })
    await untilSizesAreHandled(page)
    expect(await scrollingPart(), `part that scrolls in a lower window than the one ${at}`).toEqual({ list: false, dialog: true })
    await page.setViewportSize(size)
    await untilSizesAreHandled(page)
    expect(await scrollingPart(), `part that scrolls after the window has grown again ${at}`).toEqual(expected)
    if (!expected.list) continue
    await expect(dialog.getByRole('heading', { name: 'Invite asked members again?' })).toBeInViewport({ ratio: 1 })
    await expectButtonsInView(dialog, `after the window has grown again ${at}`)
  }
})
