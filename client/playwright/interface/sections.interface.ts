/// <reference lib="dom" />
import { expect, test, type Page } from '../support/fixtures.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US' })

const sections = Array.from({ length: 4 }, (_, index) => ({
  id: index + 1,
  name: `${index + 1} ${'Weihnachtsoratorium'.repeat(6)}`.slice(0, 100),
}))
const organizer = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'organizer@example.org', language: 'en', active: true, organizer: true }
const members = [
  organizer,
  ...Array.from({ length: 22 }, (_, index) => ({ ...organizer, id: 100 + index, lastName: `Member ${index}`, mail: `m${index}@example.org`, organizer: false, sectionId: 1 })),
]
const sizes = [
  [320, '100%'],
  [390, '200%'],
] as const

/** Serves an organizer's session, 4 sections with long names and their members, so the pages need neither a sign-in link nor stored data. */
async function serve(page: Page): Promise<void> {
  await page.route('**/api/session', (route) => route.fulfill({ json: organizer }))
  await page.route('**/api/members', (route) => route.fulfill({ json: members }))
  await page.route('**/api/sections', (route) => route.fulfill({ json: sections }))
}

/** Sets a width and a height of the viewport and a size of the text and waits for the fonts of the client. */
async function resize(page: Page, width: number, fontSize: string, height = 844): Promise<void> {
  await page.setViewportSize({ width, height })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, fontSize)
  await untilSettled(page)
}

test('list of sections with long names scrolls only vertically and puts the number below the name', async ({ page }) => {
  await serve(page)
  await page.goto('/settings/sections')
  await expect(page.getByText('22 members')).toBeVisible()
  for (const [width, fontSize] of sizes) {
    await resize(page, width, fontSize)
    const layout = await page.locator('main ul').evaluate((list) => {
      const viewport = document.documentElement.clientWidth
      const rows = [...list.querySelectorAll('li')].map((row) => {
        const [name, count] = [row.querySelector('a')!, row.querySelector('a + span')!]
        const [nameBox, countBox] = [name.getBoundingClientRect(), count.getBoundingClientRect()]
        return { nameInside: nameBox.left >= 0 && nameBox.right <= viewport, countBelow: countBox.top >= nameBox.bottom - 1, name: name.textContent }
      })
      return { fits: document.documentElement.scrollWidth <= viewport, rows }
    })
    expect(layout, `${width} px with text at ${fontSize}`).toEqual({
      fits: true,
      rows: sections.map((section) => ({ nameInside: true, countBelow: true, name: section.name })),
    })
  }
})

test('wide list of sections puts the number beside the name', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 844 })
  await page.goto('/settings/sections')
  await expect(page.getByText('22 members')).toBeVisible()
  const beside = await page.locator('main li').first().evaluate((row) => {
    const [nameBox, countBox] = [row.querySelector('a')!.getBoundingClientRect(), row.querySelector('a + span')!.getBoundingClientRect()]
    return countBox.left >= nameBox.right && countBox.top < nameBox.bottom
  })
  expect(beside).toBe(true)
})

test('form of a section with a long name and 22 members scrolls only vertically', async ({ page }) => {
  await serve(page)
  await page.goto('/settings/sections/1')
  await expect(page.getByText(/has 22 members/)).toBeVisible()
  for (const [width, fontSize] of sizes) {
    await resize(page, width, fontSize)
    const layout = await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight)
      const bar = document.querySelector('[data-slot=action-bar]')!.getBoundingClientRect()
      const deletion = [...document.querySelectorAll('main [data-slot=section]')].at(-1)!.getBoundingClientRect()
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      return { fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth, band: (deletion.top - bar.bottom) / rem }
    })
    expect(layout.fits, `${width} px with text at ${fontSize}`).toBe(true)
    expect(layout.band, `${width} px with text at ${fontSize}`).toBeCloseTo(0.5, 2)
  }
  await resize(page, 1280, '100%')
  const wideBand = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
    const bar = document.querySelector('[data-slot=action-bar]')!.getBoundingClientRect()
    const deletion = [...document.querySelectorAll('main [data-slot=section]')].at(-1)!.getBoundingClientRect()
    return (deletion.top - bar.bottom) / parseFloat(getComputedStyle(document.documentElement).fontSize)
  })
  expect(wideBand).toBeCloseTo(1, 2)
})

test('empty list "Members" wraps a long search term', async ({ page }) => {
  await serve(page)
  await page.goto('/settings/sections/1')
  await page.getByRole('searchbox').fill('W'.repeat(100))
  await expect(page.getByText(/^No member matches/)).toBeVisible()
  for (const [width, fontSize] of sizes) {
    await resize(page, width, fontSize)
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
    expect(fits, `${width} px with text at ${fontSize}`).toBe(true)
  }
})

test('list "Members" wraps a long name and its section inside the row', async ({ page }) => {
  const long = { ...organizer, id: 200, firstName: 'Ida', lastName: 'L'.repeat(100), mail: 'ida@example.org', organizer: false, sectionId: 2 }
  await serve(page)
  await page.route('**/api/members', (route) => route.fulfill({ json: [...members, long] }))
  await page.goto('/settings/sections/1')
  const row = page.locator('li').filter({ has: page.getByRole('checkbox', { name: /^Ida L/ }) })
  await expect(row).toBeVisible()
  for (const [width, fontSize] of sizes) {
    await resize(page, width, fontSize)
    const layout = await row.evaluate((item) => {
      const inside = (element: Element) => {
        const [box, rowBox] = [element.getBoundingClientRect(), item.getBoundingClientRect()]
        return box.left >= rowBox.left && box.right <= rowBox.right && box.top >= rowBox.top && box.bottom <= rowBox.bottom
      }
      const name = [...item.querySelectorAll('span')].find((span) => span.textContent === `Ida ${'L'.repeat(100)}`)!
      const end = [...item.querySelectorAll('span')].find((span) => span.textContent.startsWith('in 2 '))!
      return { fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth, name: inside(name), end: inside(end) }
    })
    expect(layout, `${width} px with text at ${fontSize}`).toEqual({ fits: true, name: true, end: true })
  }
})

test('bar of the form of a section sticks while the list scrolls', async ({ page }) => {
  const many = Array.from({ length: 100 }, (_, index) => ({ ...organizer, id: 300 + index, lastName: `Many ${index}`, mail: `many${index}@example.org`, organizer: false }))
  await serve(page)
  await page.route('**/api/members', (route) => route.fulfill({ json: many }))
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/settings/sections/1')
  await page.getByRole('checkbox', { name: /^Ada Many 50/ }).scrollIntoViewIfNeeded()
  const buttons = await page.getByRole('button', { name: 'Save' }).evaluate((save) => {
    const cancel = [...save.parentElement!.querySelectorAll('button')].find((button) => button.textContent === 'Cancel')!
    const visible = (element: Element) => {
      const box = element.getBoundingClientRect()
      return box.top >= 0 && box.bottom <= window.innerHeight
    }
    const edge = save.closest('[data-slot=action-bar]')!
    return { save: visible(save), cancel: visible(cancel), atBottom: Math.round(edge.getBoundingClientRect().bottom) === window.innerHeight, edge: getComputedStyle(edge).borderTopWidth !== '0px' }
  })
  expect(buttons).toEqual({ save: true, cancel: true, atBottom: true, edge: true })
  await page.getByRole('checkbox', { name: /^Ada Many 98/ }).focus()
  await page.keyboard.press('Tab')
  const last = page.getByRole('checkbox', { name: /^Ada Many 99/ })
  await expect(last).toBeFocused()
  const above = await last.evaluate((checkbox) => {
    const bar = document.querySelector('[data-slot=action-bar]')!
    return checkbox.getBoundingClientRect().bottom <= bar.getBoundingClientRect().top
  })
  expect(above).toBe(true)
})

test('fields of the form of a section scroll clear of the bar in a short window', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 500 })
  await page.goto('/settings/sections/1')
  await expect(page.getByText(/has 22 members/)).toBeVisible()
  await untilSettled(page)
  const sticks = await page.evaluate(() => {
    const bar = document.querySelector('[data-slot=action-bar]')!
    const rows = document.querySelector('form fieldset fieldset > [data-slot=section]')!
    return getComputedStyle(bar).position === 'sticky' && bar.getBoundingClientRect().top < rows.getBoundingClientRect().bottom
  })
  expect(sticks).toBe(true)
  const group = page.getByRole('group', { name: 'Members' })
  const options = group.getByRole('radio')
  await expect(options).toHaveCount(3)
  const checkboxes = group.getByRole('checkbox')
  await expect(checkboxes).toHaveCount(members.length)
  const fields = [page.getByRole('textbox', { name: 'Name' }), group.getByRole('searchbox'), ...(await options.all()), checkboxes.first(), checkboxes.last()]
  for (const field of fields) {
    await field.focus()
    await expect(field).toBeFocused()
    const layout = await field.evaluate((element) => ({
      clear: element.getBoundingClientRect().bottom <= document.querySelector('[data-slot=action-bar]')!.getBoundingClientRect().top,
      fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    }))
    expect(layout, await field.evaluate((element) => element.outerHTML.slice(0, 80))).toEqual({ clear: true, fits: true })
  }
})

for (const [width, height, fontSize] of [
  [1280, 470, '100%'],
  [1280, 480, '200%'],
  [390, 844, '200%'],
] as const) {
  test(`bar of the form of a section stays below the last row in a window of ${width} by ${height} px with text at ${fontSize}`, async ({ page }) => {
    await serve(page)
    await page.goto('/settings/sections/1')
    await expect(page.getByText(/has 22 members/)).toBeVisible()
    await resize(page, width, fontSize, height)
    const places = await page.evaluate(() => {
      const root = document.documentElement
      const bar = document.querySelector('[data-slot=action-bar]')!
      const rows = document.querySelector('form fieldset fieldset > [data-slot=section]')!
      return [0, 0.5, 1].map((share) => {
        window.scrollTo(0, share * (root.scrollHeight - window.innerHeight))
        return Math.round(bar.getBoundingClientRect().top - rows.getBoundingClientRect().bottom)
      })
    })
    expect(places).toEqual([0, 0, 0])
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingBottom)).toBe('0px')
  })
}

async function barJoin(page: Page, card: string) {
  return page.evaluate((selector) => {
    const bar = document.querySelector('[data-slot=action-bar]')!
    const above = document.querySelector(selector)!
    const barBox = bar.getBoundingClientRect()
    const box = above.getBoundingClientRect()
    const barStyle = getComputedStyle(bar)
    const cardStyle = getComputedStyle(above)
    return {
      top: barBox.top - box.bottom,
      left: barBox.left - box.left,
      right: barBox.right - box.right,
      edge: cardStyle.borderBottomWidth,
      cardRadius: cardStyle.borderBottomLeftRadius,
      barTop: barStyle.borderTopWidth,
      barBottom: barStyle.borderBottomWidth,
      barRadius: barStyle.borderBottomLeftRadius,
      cardTopRadius: cardStyle.borderTopLeftRadius,
    }
  }, card)
}

function joined(width: number, cardTopRadius: string) {
  const round = width === 1280
  expect(cardTopRadius === '0px', `square top of the card at ${width} px`).toBe(!round)
  return { top: 0, left: 0, right: 0, edge: '0px', cardRadius: '0px', barTop: '1px', barBottom: '1px', barRadius: round ? cardTopRadius : '0px', cardTopRadius }
}

test('bar of the form of a section joins the card of the rows and the card of the field "Name"', async ({ page }) => {
  await serve(page)
  await page.goto('/settings/sections/1')
  await expect(page.getByRole('group', { name: 'Members' })).toBeVisible()
  for (const width of [1280, 320]) {
    await resize(page, width, '100%')
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const join = await barJoin(page, 'form fieldset fieldset > [data-slot=section]')
    expect(join, `rows at ${width} px`).toEqual(joined(width, join.cardTopRadius))
  }
  await page.route('**/api/members', (route) => route.fulfill({ json: [] }))
  await page.goto('/settings/sections/1')
  await expect(page.getByText('has no member.', { exact: false })).toBeVisible()
  for (const width of [1280, 320]) {
    await resize(page, width, '100%')
    const join = await barJoin(page, 'form [data-slot=section]')
    expect(join, `name at ${width} px`).toEqual(joined(width, join.cardTopRadius))
  }
})
