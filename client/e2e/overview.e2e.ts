/// <reference lib="dom" />
import { readFile } from 'node:fs/promises'
import { created, isoDay } from './data.ts'
import { expect, test, type Locator, type Page } from './fixtures.ts'
import { session } from './session.ts'
import { untilSettled } from './settled.ts'

test.use({ locale: 'en-US' })

const longName = 'W'.repeat(100)
const organizer = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'organizer@example.org', language: 'en', active: true, organizer: true }
const gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
  start: { date: '2027-03-12' },
  end: { date: '2027-03-14' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
}
const pendingRow = { invitationId: 1, firstName: 'Grace', lastName: 'Hopper', sectionId: 1, status: 'pending', outsideSpan: false, linkActive: true, notified: true, active: true, mail: 'sent' }
const overview = {
  rows: [pendingRow],
  totals: { accepted: 0, tentative: 0, declined: 0, pending: 1, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 },
  sections: [{ id: 1, name: longName }],
  cancellationMails: 1,
}
const wide = 1280
const sizes = [
  [320, '100%'],
  [390, '200%'],
  [wide, '100%'],
] as const
const whollyShown = { textInside: true, onScreen: true }
const whole = { fits: true, ...whollyShown }

async function openOverview(page: Page): Promise<void> {
  await page.route('**/api/session', (route) => route.fulfill({ json: organizer }))
  await page.route('**/api/members', (route) => route.fulfill({ json: [organizer] }))
  await page.route('**/api/sections', (route) => route.fulfill({ json: overview.sections }))
  await page.route('**/api/settings', (route) => route.fulfill({ json: { settings: [], mailPasswordSet: true } }))
  await page.route('**/api/gatherings/5/line-up', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/gatherings', (route) => route.fulfill({ json: { upcoming: [], past: [], projects: [] } }))
  await page.route('**/api/gatherings/5', (route) => route.fulfill({ json: gathering }))
  await page.route('**/api/gatherings/5/invitations', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/gatherings/5/overview', (route) => route.fulfill({ json: overview }))
  await page.goto('/gatherings/5')
  await expect(page.getByRole('link', { name: 'Grace Hopper' })).toBeVisible()
}

async function groupByStatus(page: Page): Promise<void> {
  await page.getByRole('combobox', { name: 'Group by' }).click()
  await page.getByRole('option', { name: 'Status' }).click()
}

async function resize(page: Page, width: number, fontSize: string): Promise<void> {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, fontSize)
  await untilSettled(page)
  for (const name of [/^Staffing/, /^More filters/]) {
    await expect(page.getByRole('button', { name })).toBeVisible({ visible: width < wide })
  }
}

async function openFilters(page: Page, width: number): Promise<void> {
  const moreFilters = page.getByRole('button', { name: /^More filters/ })
  if (width < wide && (await moreFilters.getAttribute('aria-expanded')) === 'false') await moreFilters.click()
  await expect(chipOf(page)).toBeVisible()
}

function buttonOf(page: Page): Locator {
  return page.getByRole('button', { name: `${longName}, filter list`, exact: true })
}

function chipOf(page: Page): Locator {
  return page.getByRole('toolbar', { name: 'Sections' }).getByRole('button', { name: `${longName} 1`, exact: true })
}

type Box = { x: number; y: number; width: number; height: number }

async function boxOf(element: Locator): Promise<Box> {
  return (await element.boundingBox())!
}

function expectRightOf(left: Box, right: Box, message: string): void {
  expect(right.x, `${message}, right of it`).toBeGreaterThanOrEqual(left.x + left.width)
  expect(Math.abs(right.y + right.height / 2 - left.y - left.height / 2), `${message}, on its line`).toBeLessThanOrEqual(2)
}

function expectAlignedPairs(boxes: Box[], at: string): void {
  const [sort, sortSelect, group, groupSelect] = boxes as [Box, Box, Box, Box]
  expectRightOf(sort, sortSelect, `first select beside its label at ${at}`)
  expectRightOf(group, groupSelect, `second select beside its label at ${at}`)
  expect(group.y, `second pair below the first at ${at}`).toBeGreaterThanOrEqual(sortSelect.y + sortSelect.height)
  expect(Math.abs(groupSelect.y - sortSelect.y - sortSelect.height - 16), `1rem between the pairs at ${at}`).toBeLessThanOrEqual(1)
  expect(Math.abs(groupSelect.x - sortSelect.x), `left edges of the selects at ${at}`).toBeLessThanOrEqual(1)
}

function expectOneLine(boxes: Box[], at: string): void {
  for (const [index, box] of boxes.slice(1).entries()) expectRightOf(boxes[index]!, box, `part ${index + 1} after part ${index} at ${at}`)
}

async function layoutOf(element: Locator) {
  return element.evaluate((target) => {
    const viewport = document.documentElement.clientWidth
    const text = document.createRange()
    text.selectNodeContents(target)
    const [box, textBox] = [target.getBoundingClientRect(), text.getBoundingClientRect()]
    const quarterLine = parseFloat(getComputedStyle(target).lineHeight) / 4
    return {
      fits: document.documentElement.scrollWidth <= viewport,
      textInside: textBox.left >= box.left - 1 && textBox.right <= box.right + 1 && textBox.top >= box.top - quarterLine && textBox.bottom <= box.bottom + quarterLine,
      onScreen: box.left >= 0 && box.right <= viewport,
    }
  })
}

async function insideRoundedEdge(chip: Locator): Promise<boolean> {
  return chip.evaluate((target) => {
    const box = target.getBoundingClientRect()
    const radius = Math.min(parseFloat(getComputedStyle(target).borderTopLeftRadius), box.width / 2, box.height / 2)
    const text = document.createRange()
    text.selectNodeContents(target)
    const intoCorner = (distance: number) => Math.max(0, radius - distance)
    return [...text.getClientRects()]
      .filter((line) => line.width > 0)
      .every((line) => Math.hypot(intoCorner(Math.min(line.left - box.left, box.right - line.right)), intoCorner(Math.min(line.top - box.top, box.bottom - line.bottom))) <= radius)
  })
}

async function checkMarkWidth(control: Locator): Promise<number> {
  return control.locator('svg').evaluate((icon) => icon.getBoundingClientRect().width / parseFloat(getComputedStyle(document.documentElement).fontSize))
}

test('long name of a section wraps inside its button in the staffing block and in the row of a member', async ({ page }) => {
  await openOverview(page)
  await groupByStatus(page)
  const button = buttonOf(page)
  const sectionInRow = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Grace Hopper' }) }).getByText(longName, { exact: true })
  for (const [width, fontSize] of sizes) {
    await resize(page, width, fontSize)
    expect(await layoutOf(button), `${width} px with text at ${fontSize}`).toEqual(whole)
    await expect(button).toHaveText(longName)
    expect(await layoutOf(sectionInRow), `row of the member at ${width} px with text at ${fontSize}`).toEqual(whole)
  }
  const sentence = page.getByRole('listitem').filter({ has: button }).locator(':scope > span').first()
  const [buttonBox, sentenceBox] = [await button.boundingBox(), await sentence.boundingBox()]
  expect(buttonBox!.x + buttonBox!.width, 'button left of the sentence').toBeLessThanOrEqual(sentenceBox!.x)
})

const scrollBarWidth = 15

test('overview beside the sidebar on a page 992 px wide shows staffing in columns and every filter without a disclosure', async ({ page }) => {
  await page.setViewportSize({ width: 992 + scrollBarWidth, height: 844 })
  await openOverview(page)
  const sections = Array.from({ length: 13 }, (_, index) => ({ id: index + 1, name: `Section ${index + 1}` }))
  await page.route('**/api/gatherings/5/overview', (route) => route.fulfill({ json: { ...overview, sections } }))
  await page.reload()
  expect(await page.evaluate(() => document.body.getBoundingClientRect().width)).toBe(992)
  await expect(page.locator('[data-slot=sidebar]')).toBeVisible()
  await expect(page.getByRole('toolbar', { name: 'Sections' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^(Staffing|More filters)/ })).toHaveCount(0)
  const row = page.getByRole('region', { name: 'Staffing' }).getByRole('listitem').first()
  const [name, sentence, boxes] = await Promise.all([row.getByRole('button').first(), row.locator(':scope > span').first(), row.locator('[data-slot=staffing-box]').first()].map((part) => part.boundingBox()))
  expect(name!.x + name!.width, 'sentence beside the name').toBeLessThanOrEqual(sentence!.x)
  expect(sentence!.x + sentence!.width, 'boxes beside the sentence').toBeLessThanOrEqual(boxes!.x)
  expect(boxes!.y, 'boxes on the line of the sentence').toBeLessThan(sentence!.y + sentence!.height)
  await groupByStatus(page)
  const invitation = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Grace Hopper' }) })
  const paddingAfterColumns = await invitation.evaluate((element) => element.getBoundingClientRect().right - element.lastElementChild!.getBoundingClientRect().right)
  expect(paddingAfterColumns, 'padding after the last column').toBeGreaterThanOrEqual(16)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('long name of a section wraps inside its chip in the filters', async ({ page }) => {
  await openOverview(page)
  const chip = chipOf(page)
  const content = page.getByText('1 invitation', { exact: true }).locator('..')
  for (const [width, fontSize] of sizes) {
    await resize(page, width, fontSize)
    await openFilters(page, width)
    const at = `${width} px with text at ${fontSize}`
    expect(await layoutOf(chip), at).toEqual(whole)
    expect(await insideRoundedEdge(chip), `name inside the rounded edge at ${at}`).toBe(true)
    const [chipBox, contentBox] = [await chip.boundingBox(), await content.boundingBox()]
    expect(chipBox!.x + chipBox!.width, `chip inside the content at ${at}`).toBeLessThanOrEqual(contentBox!.x + contentBox!.width + 1)
  }
})

test('long name of a section wraps in button, chip, count and heading while its filter is on and the rows are grouped by section', async ({ page }) => {
  await openOverview(page)
  await buttonOf(page).click()
  const places = {
    button: buttonOf(page),
    chip: chipOf(page),
    count: page.getByText(`1 of 1 invitations: ${longName}`, { exact: true }),
    heading: page.getByRole('heading', { name: `${longName} (1)`, exact: true }),
  }
  await expect(places.button).toHaveAttribute('aria-pressed', 'true')
  for (const [width, fontSize] of sizes) {
    await resize(page, width, fontSize)
    await openFilters(page, width)
    const at = `${width} px with text at ${fontSize}`
    await expect(places.chip).toHaveAttribute('aria-pressed', 'true')
    for (const [name, place] of Object.entries(places)) {
      expect(await layoutOf(place), `${name} at ${at}`).toEqual(whole)
    }
    for (const [name, place, size] of [['button', places.button, 1], ['chip', places.chip, 0.875]] as const) {
      expect(await checkMarkWidth(place), `width of the check mark in rem in the ${name} at ${at}`).toBeCloseTo(size, 2)
    }
  }
})

const languages = [
  { locale: 'en-US', sort: 'Sort by', group: 'Group by', arrival: 'Arrival', nothing: 'Nothing' },
  { locale: 'de-DE', sort: 'Sortieren nach', group: 'Gruppieren nach', arrival: 'Anreise', nothing: 'Nichts' },
]

async function controlBoxes(page: Page, { sort, group }: (typeof languages)[number]): Promise<Box[]> {
  const parts = [sort, group].flatMap((name) => [page.locator('label').filter({ hasText: name }), page.getByRole('combobox', { name, exact: true })])
  return Promise.all(parts.map(boxOf))
}

async function pairOf(page: Page, name: string) {
  const label = page.locator('label').filter({ hasText: name })
  const select = await boxOf(page.getByRole('combobox', { name, exact: true }))
  const { y, height } = await boxOf(label)
  const measured = await label.evaluate((target) => {
    const text = document.createRange()
    text.selectNodeContents(target)
    const pair = target.parentElement!
    return { text: text.getBoundingClientRect().width, gap: parseFloat(getComputedStyle(pair).columnGap), room: pair.getBoundingClientRect().width }
  })
  return { name, select, beside: select.y < y + height, ...measured }
}

async function enlargeText(page: Page, fontSize: string): Promise<void> {
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, fontSize)
  await untilSettled(page)
}

async function openSkeleton(page: Page): Promise<Locator> {
  await page.route('**/api/gatherings/5/overview', () => new Promise<void>(() => {}))
  await page.reload()
  const parts = page.locator('[data-part=sort-and-group] > div > *')
  await expect(parts).toHaveCount(4)
  return parts
}

for (const language of languages) {
  test.describe(`sorting and grouping in ${language.locale}`, () => {
    test.use({ locale: language.locale })

    test('stands in two aligned pairs on a phone and on one line on a wide page', async ({ page }) => {
      await openOverview(page)
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 844 })
        await untilSettled(page)
        expectAlignedPairs(await controlBoxes(page, language), `${width} px`)
      }
      await page.setViewportSize({ width: wide, height: 844 })
      await untilSettled(page)
      expectOneLine(await controlBoxes(page, language), `${wide} px`)
    })

    for (const touch of [false, true]) {
      test.describe(touch ? 'with native selects' : 'with the selects of the client', () => {
        test.use({ viewport: { width: 390, height: 844 }, hasTouch: touch, isMobile: touch })

        test('stays in aligned pairs after another choice', async ({ page }) => {
          await openOverview(page)
          await untilSettled(page)
          expectAlignedPairs(await controlBoxes(page, language), 'before the choice')
          for (const [name, option] of [[language.sort, language.arrival], [language.group, language.nothing]] as const) {
            const select = page.getByRole('combobox', { name, exact: true })
            if (touch) {
              await select.selectOption({ label: option })
            } else {
              await select.click()
              await page.getByRole('option', { name: option, exact: true }).click()
              await expect(select).toHaveText(option)
            }
          }
          expectAlignedPairs(await controlBoxes(page, language), 'after the choice')
        })
      })
    }
  })
}

test.describe('sorting and grouping in German with text at 200 %', () => {
  test.use({ locale: 'de-DE' })

  test('puts each select below its own label on a phone', async ({ page }) => {
    const german = languages[1]!
    await openOverview(page)
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%'
      })
      await untilSettled(page)
      const boxes = await controlBoxes(page, german)
      for (const [index, box] of boxes.entries()) {
        expect(Math.abs(box.x - boxes[0]!.x), `left edge of part ${index} at ${width} px`).toBeLessThanOrEqual(1)
        if (index > 0) expect(box.y, `part ${index} below the part before it at ${width} px`).toBeGreaterThanOrEqual(boxes[index - 1]!.y + boxes[index - 1]!.height)
      }
      for (const name of [german.sort, german.group]) {
        expect(await layoutOf(page.locator('label').filter({ hasText: name })), `label "${name}" at ${width} px`).toMatchObject(whollyShown)
        const select = page.getByRole('combobox', { name, exact: true })
        expect(await layoutOf(select), `select "${name}" at ${width} px`).toMatchObject(whollyShown)
        expect(await select.locator('[data-slot=select-value]').evaluate((value) => value.scrollWidth <= value.clientWidth), `value of "${name}" at ${width} px`).toBe(true)
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'page scrolls only vertically at 390 px').toBe(true)
  })
})

test.describe('sorting and grouping in German with text above 200 %', () => {
  test.use({ locale: 'de-DE' })

  test('wraps a label wider than the page', async ({ page }) => {
    const german = languages[1]!
    await openOverview(page)
    await page.setViewportSize({ width: 320, height: 844 })
    for (const [fontSize, rem] of [['250%', 40], ['300%', 48]] as const) {
      await enlargeText(page, fontSize)
      const [, sortSelect, group] = (await controlBoxes(page, german)) as [Box, Box, Box, Box]
      expect(Math.abs(group.y - sortSelect.y - sortSelect.height - rem), `1rem between the pairs with text at ${fontSize}`).toBeLessThanOrEqual(1)
      for (const name of [german.sort, german.group]) {
        expect(await layoutOf(page.locator('label').filter({ hasText: name })), `label "${name}" with text at ${fontSize}`).toMatchObject(whollyShown)
        expect(await layoutOf(page.getByRole('combobox', { name, exact: true })), `select "${name}" with text at ${fontSize}`).toMatchObject({ onScreen: true })
      }
    }
  })
})

for (const language of languages) {
  test.describe(`room for sorting and grouping in ${language.locale}`, () => {
    test.use({ locale: language.locale })

    test('decides about each select beside or below its label with text at 200 %', async ({ page }) => {
      await openOverview(page)
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%'
      })
      const arrangements = new Set<boolean>()
      for (let width = 320; width <= 560; width += 10) {
        await page.setViewportSize({ width, height: 844 })
        await untilSettled(page)
        const pairs = await Promise.all([language.sort, language.group].map((name) => pairOf(page, name)))
        const widestText = Math.max(...pairs.map(({ text }) => text))
        for (const { name, beside, text, gap, select, room } of pairs) {
          arrangements.add(beside)
          const needed = text + gap + select.width
          if (beside) expect(needed, `room for "${name}" beside its select at ${width} px`).toBeLessThanOrEqual(room + 1)
          else expect(needed, `no room for "${name}" beside its select at ${width} px`).toBeGreaterThanOrEqual(room - 1)
        }
        if (pairs.every(({ beside, gap, select, room }) => beside && widestText + gap + select.width <= room)) {
          expect(Math.abs(pairs[0]!.select.x - pairs[1]!.select.x), `left edges of the selects at ${width} px`).toBeLessThanOrEqual(1)
        }
      }
      expect(arrangements.size, 'arrangements that the widths cover').toBe(2)
    })

    for (const touch of [false, true]) {
      test.describe(touch ? 'with native selects' : 'with the selects of the client', () => {
        test.use({ viewport: { width: 390, height: 844 }, hasTouch: touch, isMobile: touch })

        for (const fontSize of ['100%', '200%']) {
          test(`stays in place when the skeleton gives way on a phone with text at ${fontSize}`, async ({ page }) => {
            await openOverview(page)
            await enlargeText(page, fontSize)
            const loaded = await controlBoxes(page, language)
            const bars = await openSkeleton(page)
            await enlargeText(page, fontSize)
            const skeleton = await Promise.all((await bars.all()).map(boxOf))
            for (const index of [1, 3]) {
              expect(Math.abs(skeleton[index]!.x - loaded[index]!.x), `left edge of part ${index}`).toBeLessThanOrEqual(1)
              expect(Math.abs(skeleton[index]!.y - skeleton[0]!.y - loaded[index]!.y + loaded[0]!.y), `distance of part ${index} from the first label`).toBeLessThanOrEqual(1)
            }
          })
        }
      })
    }
  })
}

test('skeleton of sorting and grouping stands in two aligned pairs on a phone and on one line on a wide page', async ({ page }) => {
  await openOverview(page)
  const bars = await openSkeleton(page)
  for (const [width, expectArrangement] of [[390, expectAlignedPairs], [wide, expectOneLine]] as const) {
    await page.setViewportSize({ width, height: 844 })
    await untilSettled(page)
    expectArrangement(await Promise.all((await bars.all()).map(boxOf)), `${width} px`)
  }
})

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
