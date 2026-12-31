/// <reference lib="dom" />
import { tokenColour } from './fill.ts'
import { expect, test, type Page } from './fixtures.ts'
import { boxOf, gathering, lineUp, members, near, open, project, reportSafeArea, roomOfScrollBar, serve, totals } from './organizer-area.ts'

test.use({ locale: 'en-US', launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--disable-features=OverlayScrollbar'] } })

const nameOfEnsemble = (page: Page) => page.locator('header span').first()
const mainHeading = (page: Page) => page.getByRole('heading', { level: 1 })
const firstSection = (page: Page) => page.locator('main [data-slot=section]').first()

async function colourAt(page: Page, x: number, y: number): Promise<number[]> {
  const image = await page.screenshot({ clip: { x, y, width: 1, height: 1 } })
  return page.evaluate(async (bytes) => {
    const context = new OffscreenCanvas(1, 1).getContext('2d')!
    context.drawImage(await createImageBitmap(new Blob([new Uint8Array(bytes)])), 0, 0)
    return [...context.getImageData(0, 0, 1, 1).data]
  }, [...image])
}

for (const width of [1280, 390]) {
  test(`name of the ensemble and main heading keep their place across the organizer area at ${width} px`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/members')
    const [header, heading] = [await boxOf(nameOfEnsemble(page)), await boxOf(mainHeading(page))]
    for (const path of ['/members/100', '/settings', '/settings/contact', '/settings/sections/1', '/gatherings/5/edit', '/gatherings/new', '/gatherings']) {
      await open(page, path)
      const [ownHeader, own] = [await boxOf(nameOfEnsemble(page)), await boxOf(mainHeading(page))]
      near(ownHeader.left, header.left, `${path}, left edge of the name`)
      near(own.left, heading.left, `${path}, left edge of the heading`)
      near(own.top, heading.top, `${path}, top of the heading`)
    }
    await open(page, '/gatherings/5')
    const links = await boxOf(page.getByRole('navigation', { name: 'Previous and next gathering' }))
    const [place, title] = [await boxOf(page.getByText('Drübeck Abbey').first()), await boxOf(mainHeading(page))]
    near(links.left, heading.left, 'left edge of the links to other gatherings')
    near(links.top, heading.top, 'top of the links to other gatherings')
    near(place.left, heading.left, 'left edge of the place line')
    expect(place.top).toBeGreaterThanOrEqual(links.bottom - 1)
    near(title.left, heading.left, 'left edge of the heading below the place line')
    expect(title.top).toBeGreaterThanOrEqual(place.bottom - 1)
  })
}

test('empty row of 44 px stands between the edge of the window or the header and the main heading of the first level', async ({ page }) => {
  await serve(page)
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/members')
    const row = page.locator('[data-slot=breadcrumbs-row]')
    await expect(row).toBeEmpty()
    const box = await boxOf(row)
    near(box.top, width === 1280 ? 16 : (await boxOf(page.getByRole('banner'))).bottom, `top of the row at ${width} px`)
    near(box.bottom - box.top, 44, `height of the row at ${width} px`)
    near((await boxOf(mainHeading(page))).top, box.bottom, `top of the heading at ${width} px`)
  }
})

test('row of the breadcrumbs keeps its place and height while the next page loads', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 844 })
  await open(page, '/projects/7')
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/members', async (route) => {
    await released
    await route.fallback()
  })
  const trail = page.getByRole('navigation', { name: 'Parent pages' })
  const row = page.locator('[data-slot=breadcrumbs-row]')
  const before = await boxOf(row)
  const held = page.waitForRequest('**/api/members')
  await page.evaluate(() => {
    history.pushState({}, '', '/projects/7/line-up')
  })
  await held
  await expect(trail.getByRole('listitem')).toHaveText(['Gatherings', 'Weihnachtsoratorium'])
  await expect(trail.getByRole('link')).toHaveCount(2)
  expect(await boxOf(row)).toEqual(before)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(trail.getByRole('listitem')).toHaveText(['Weihnachtsoratorium'])
  await page.setViewportSize({ width: 1280, height: 844 })
  await expect(page.locator('[data-slot=sidebar]')).toBeVisible()
  release()
  await expect(trail.getByRole('listitem')).toHaveText(['Gatherings', 'Weihnachtsoratorium', 'Line-up'])
  expect(await boxOf(row)).toEqual(before)
})

test('list and form of a gathering fill the wide frame, other forms the narrow column and a personal link the narrow frame in the middle', async ({ page }) => {
  await serve(page)
  for (const width of [1280, 1920]) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/members')
    const heading = await boxOf(mainHeading(page))
    if (width === 1920) near((await boxOf(firstSection(page))).width, 62 * 16, `list at ${width} px`)
    for (const path of ['/members/100', '/settings/contact', '/settings/sections/1', '/gatherings/5/invite', '/projects/new']) {
      await open(page, path)
      const section = await boxOf(firstSection(page))
      near(section.left, heading.left, `${path} at ${width} px, left edge`)
      near(section.width, 34 * 16, `${path} at ${width} px, width`)
    }
    await open(page, '/gatherings/new')
    const form = await boxOf(firstSection(page))
    near(form.left, heading.left, `form of a gathering at ${width} px, left edge`)
    near(form.width, Math.min(62 * 16, (await boxOf(page.getByRole('main'))).width - 32), `form of a gathering at ${width} px, width`)
    await open(page, '/invitation#unknown')
    const section = await boxOf(firstSection(page))
    const room = await page.evaluate(() => document.body.getBoundingClientRect().width)
    near(section.width, 32 * 16, `personal link at ${width} px, width`)
    near(section.left + section.width / 2, room / 2, `personal link at ${width} px, middle`)
  }
})

test('line below the heading of the choice of members wraps at the reading width', async ({ page }) => {
  await serve(page)
  const long = 'W'.repeat(100)
  await page.route('**/api/gatherings/5', (route) => route.fulfill({ json: { ...gathering, title: long } }))
  await page.route('**/api/projects/7', (route) => route.fulfill({ json: { ...project, name: long } }))
  await page.route('**/api/projects/7/gatherings', (route) => route.fulfill({ json: { upcoming: [{ gathering, counts: totals, otherProjects: [] }], pastAndCancelled: [] } }))
  await page.setViewportSize({ width: 1280, height: 844 })
  for (const path of ['/gatherings/5/invite', '/projects/7/invite']) {
    await open(page, path)
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    const line = page.locator('main p').filter({ hasText: long }).first()
    expect((await boxOf(line)).width, path).toBeLessThanOrEqual(34 * 16)
    expect(await line.evaluate((element) => element.scrollWidth <= element.clientWidth), `${path} wraps`).toBe(true)
  }
})

for (const width of [1280, 390]) {
  test(`first tick moves neither the head nor a row of the choice of members at ${width} px`, async ({ page }) => {
    await serve(page)
    await page.route('**/api/projects/7/line-up', (route) => route.fulfill({ json: [] }))
    await page.route('**/api/projects/7/gatherings', (route) => route.fulfill({ json: { upcoming: [{ gathering, counts: totals, otherProjects: [] }], pastAndCancelled: [] } }))
    await page.setViewportSize({ width, height: 844 })
    for (const path of ['/gatherings/5/invite', '/projects/7/invite', '/projects/7/shortlist']) {
      await open(page, path)
      const boxes = page.getByRole('checkbox')
      await expect(boxes, path).toHaveCount(members.length + 1)
      const tops = () => boxes.evaluateAll((all) => all.map((box) => box.getBoundingClientRect().top + window.scrollY))
      const before = await tops()
      await boxes.nth(1).click()
      await expect(page.getByRole('checkbox', { name: 'Select all shown' })).toBeChecked({ indeterminate: true })
      expect(await tops(), path).toEqual(before)
      await expect(page.getByRole('button', { name: 'Clear all ticks' })).toHaveCount(0)
    }
  })
}

for (const locale of ['en-US', 'de-DE']) {
  test.describe(`choice of members in ${locale}`, () => {
    test.use({ locale })

    test('tick after a preselection and tick of an asked member move neither the head nor a row', async ({ page }) => {
      const named = members.map((member, index) => ({ ...member, lastName: 'n'.repeat(index + 1) }))
      const asked = named.slice(1).map(({ id, firstName, lastName, active }) => ({ memberId: id, firstName, lastName, active, declineCount: 0, mail: 'sent' }))
      await serve(page)
      await page.route('**/api/members', (route) => route.fulfill({ json: named }))
      await page.route('**/api/projects/7/asked', (route) => route.fulfill({ json: asked }))
      await page.route('**/api/projects/7/line-up', (route) => route.fulfill({ json: [] }))
      await page.route('**/api/projects/7/gatherings', (route) => route.fulfill({ json: { upcoming: [{ gathering, counts: totals, otherProjects: [] }], pastAndCancelled: [] } }))
      await page.setViewportSize({ width: 390, height: 844 })
      await open(page, '/projects/7/invite')
      const boxes = page.getByRole('checkbox')
      await expect(boxes).toHaveCount(members.length + 1)
      const tops = () => boxes.evaluateAll((all) => all.map((box) => box.getBoundingClientRect().top + window.scrollY))
      const line = page.locator('fieldset p').first()
      const again = page.getByText(/^(invited again|wird erneut eingeladen)$/)

      await page.locator('#invite-preselection').click()
      await page.getByRole('option').last().click()
      await expect(line).toContainText(/40 (asked members stay unticked|angefragte Mitglieder bleiben ohne Häkchen)/)
      const before = await tops()

      await boxes.nth(1).click()
      await expect(line).toHaveText(/^0 /)
      expect(await tops(), 'tick after a preselection').toEqual(before)

      await boxes.first().click()
      await expect(again).toHaveCount(asked.length)
      expect(await tops(), 'press on the head').toEqual(before)
    })
  })
}

test('frame takes its width from the room around it', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 844 })
  await open(page, '/members')
  await page.locator('body > div').first().evaluate((room) => {
    room.style.width = '800px'
  })
  await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible()
  await expect(page.locator('[data-slot=sidebar]')).toHaveCount(0)
  near((await boxOf(page.getByRole('main'))).width, 800, 'main area')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('message about a deleted member keeps the reading width at the left edge of the frame', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 844 })
  await open(page, '/members/100')
  await page.getByRole('button', { name: 'Delete member' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: /^Delete/ }).click()
  const message = page.locator('main [data-slot=alert]').first()
  await expect(message).toBeVisible()
  await expect(page).toHaveURL(/\/members$/)
  const [box, heading] = [await boxOf(message), await boxOf(mainHeading(page))]
  near(box.left, heading.left, 'left edge')
  expect(box.width).toBeLessThanOrEqual(34 * 16)
})

test('name of the ensemble keeps its place on a short page, on a long page and while a dialog is open', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 600 })
  await open(page, '/gatherings')
  const { left } = await boxOf(nameOfEnsemble(page))
  expect(await page.evaluate(() => document.body.getBoundingClientRect().width < window.innerWidth), 'scroll bar takes room').toBe(true)
  await page.getByRole('link', { name: 'Members' }).click()
  await expect(page.getByRole('link', { name: 'Ada Member 0' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true)
  expect((await boxOf(nameOfEnsemble(page))).left).toBe(left)
  await page.setViewportSize({ width: 1280, height: 400 })
  await open(page, '/members/100')
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true)
  await page.getByRole('button', { name: 'Delete member' }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await expect(page.locator('body')).toHaveAttribute('data-scroll-locked')
  expect((await boxOf(nameOfEnsemble(page))).left).toBe(left)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveAttribute('data-scroll-locked')
  expect((await boxOf(nameOfEnsemble(page))).left).toBe(left)
})

test('section runs from edge to edge in the whole frame and is a card in the narrow column at 600 px', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 600, height: 844 })
  await open(page, '/members')
  const room = await page.evaluate(() => document.body.getBoundingClientRect().width)
  const list = await boxOf(firstSection(page))
  near(list.left, 0, 'left edge of the list')
  near(list.right, room, 'right edge of the list')
  await expect(firstSection(page)).toHaveCSS('border-left-width', '0px')
  await open(page, '/members/100')
  near((await boxOf(firstSection(page))).left, 16, 'left edge of the form')
  await expect(firstSection(page)).toHaveCSS('border-left-width', '1px')
})

test('dialog dims the room of the scroll bar like the page', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 400 })
  await open(page, '/members/100')
  await page.getByRole('button', { name: 'Delete member' }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  const [room, beside] = [await colourAt(page, 1278, 200), await colourAt(page, 1200, 200)]
  room.forEach((channel, index) => near(channel, beside[index]!, 'colour of the room'))
})

test('menu of a narrow window keeps the place of the page and dims the room of the scroll bar', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 768, height: 600 })
  await open(page, '/members')
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true)
  const before = await boxOf(mainHeading(page))
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  await expect(page.locator('body')).toHaveAttribute('data-scroll-locked')
  expect(await boxOf(page.locator('main h1'))).toEqual(before)
  const [room, beside] = [await colourAt(page, 766, 300), await colourAt(page, 750, 300)]
  room.forEach((channel, index) => near(channel, beside[index]!, 'colour of the room'))
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveAttribute('data-scroll-locked')
  expect(await boxOf(mainHeading(page))).toEqual(before)
})

test('menu as wide as the window gives its surface colour to the room of the scroll bar', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true)
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  const [room, surface] = [await colourAt(page, 388, 600), await colourAt(page, 360, 600)]
  room.forEach((channel, index) => near(channel, surface[index]!, 'colour of the room'))
})

test('content of a phone held sideways keeps clear of the safe area and the page colour fills the window', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 844, height: 390 })
  for (const path of ['/members', '/sign-in']) {
    if (path === '/sign-in') await page.route('**/api/session', (route) => route.fulfill({ status: 401 }))
    await open(page, path)
    await reportSafeArea(page, { side: 59 })
    const room = await roomOfScrollBar(page)
    const outside = await page.evaluate((right) => {
      const reaches = (element: Element) => {
        const box = element.getBoundingClientRect()
        return box.width > 1 && box.height > 1 && (box.left < 59 || box.right > right)
      }
      return [...document.querySelectorAll('#root *')].filter(reaches).map((element) => element.outerHTML.slice(0, 80))
    }, 844 - room - 59)
    expect(outside, path).toEqual([])
    const colours = await page.evaluate(() => ['html', 'body', '#root'].map((name) => getComputedStyle(document.querySelector(name)!).backgroundColor))
    expect(new Set(colours), `colours of ${path}`).toEqual(new Set([await tokenColour(page, '--background')]))
    const root = await boxOf(page.locator('#root'))
    expect([root.left, root.right], `page of ${path}`).toEqual([0, 844 - room])
    expect(root.bottom).toBeGreaterThanOrEqual(390)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), path).toBe(true)
  }
})

test('legal links at the end of a page stand above the safe area', async ({ page }) => {
  await serve(page)
  await page.route('**/api/legal-links', (route) => route.fulfill({ json: { privacyUrl: 'https://example.org/privacy', imprintUrl: 'https://example.org/imprint' } }))
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of ['/members', '/gatherings']) {
    await open(page, path)
    await reportSafeArea(page, { bottom: 34 })
    const imprint = page.getByRole('link', { name: 'Imprint' })
    await expect(imprint).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    expect((await boxOf(imprint)).bottom, path).toBeLessThanOrEqual(844 - 34)
    await expect(imprint).toBeInViewport({ ratio: 1 })
  }
})

test('main heading keeps its place beside a safe area while a dialog opens and closes', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 844, height: 390 })
  await open(page, '/members/100')
  await reportSafeArea(page, { side: 59 })
  const heading = page.locator('main h1')
  const { left } = await boxOf(heading)
  for (const [button, role] of [
    ['Menu', 'dialog'],
    ['Delete member', 'alertdialog'],
  ] as const) {
    await page.getByRole('button', { name: button }).click()
    await expect(page.getByRole(role)).toBeVisible()
    await expect(page.locator('body')).toHaveAttribute('data-scroll-locked')
    expect((await boxOf(heading)).left, `${button} open`).toBe(left)
    await page.keyboard.press('Escape')
    await expect(page.getByRole(role)).toHaveCount(0)
    await expect(page.locator('body')).not.toHaveAttribute('data-scroll-locked')
    expect((await boxOf(heading)).left, `${button} closed`).toBe(left)
  }
})

test('bar of a form keeps its buttons above the safe area only where it sticks', async ({ page }) => {
  await serve(page)
  const bar = page.locator('[data-slot=action-bar]')
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/settings/sections/1')
  await reportSafeArea(page, { bottom: 34 })
  near((await boxOf(bar)).bottom, 844, 'lower edge of the bar')
  expect((await boxOf(bar.getByRole('button').last())).bottom).toBeLessThanOrEqual(810)
  await page.setViewportSize({ width: 844, height: 390 })
  await reportSafeArea(page, { bottom: 21 })
  await expect(bar).toHaveCSS('padding-bottom', '12px')
  expect((await boxOf(bar)).top, 'bar at the end of the form').toBeGreaterThan(390)
})

test('dialog higher than the window ends above the safe area and scrolls in itself', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 844, height: 390 })
  for (const [path, button, role] of [
    ['/members/100', 'Delete member', 'alertdialog'],
    ['/projects/7', /^Remind /, 'dialog'],
  ] as const) {
    await open(page, path)
    await reportSafeArea(page, { side: 59, bottom: 21 })
    await page.evaluate(() => (document.documentElement.style.fontSize = '250%'))
    await page.getByRole('button', { name: button }).click()
    const dialog = page.getByRole(role)
    await expect(dialog).toBeVisible()
    const box = await boxOf(dialog)
    expect(box.bottom, path).toBeLessThanOrEqual(390 - 21)
    expect(box.top, path).toBeGreaterThanOrEqual(0)
    expect(box.left, path).toBeGreaterThanOrEqual(59)
    expect(await dialog.evaluate((element) => element.scrollHeight > element.clientHeight), path).toBe(true)
    await dialog.evaluate((element) => element.scrollTo(0, element.scrollHeight))
    await expect(dialog.getByRole('button').last()).toBeInViewport({ ratio: 1 })
  }
})

test('dialog that notifies the line-up shows a long project name whole at 320 px', async ({ page }) => {
  await serve(page)
  const name = 'W'.repeat(100)
  await page.route('**/api/projects/7', (route) => route.fulfill({ json: { ...project, name } }))
  await page.route('**/api/projects/7/line-up', (route) => route.fulfill({ json: lineUp.map((member) => Object.assign({}, member, { notifiable: true, remindable: false })) }))
  await page.setViewportSize({ width: 320, height: 844 })
  await open(page, '/projects/7')
  await page.getByRole('button', { name: 'Notify line-up (41)' }).click()
  const dialog = page.getByRole('dialog', { name: 'Notify the line-up?' })
  await expect(dialog).toBeVisible()
  const sentence = dialog.getByText(name)
  await expect(sentence).toBeInViewport({ ratio: 1 })
  expect(await sentence.evaluate((element) => element.scrollWidth <= element.clientWidth), 'whole name in its lines').toBe(true)
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth), 'dialog scrolls only vertically').toBe(true)
})

test('bar has the edges of its section or of the card it ends', async ({ page }) => {
  await serve(page)
  for (const path of ['/projects/7/line-up', '/settings/sections/1']) {
    await open(page, path)
    for (const width of [390, 600, 1280]) {
      await page.setViewportSize({ width, height: 844 })
      await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ visible: width < 992 })
      const bar = await boxOf(page.locator('[data-slot=action-bar]'))
      const card = await boxOf(page.locator('main [data-slot=section]:has([role=checkbox])').last())
      near(bar.left, card.left, `${path} at ${width} px, left edge`)
      near(bar.right, card.right, `${path} at ${width} px, right edge`)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    }
  }
})

for (const [width, height, bottom] of [
  [1280, 800, 0],
  [390, 844, 0],
  [390, 844, 34],
] as const) {
  test(`focused field stands above the bar at ${width} by ${height} px with a safe area of ${bottom} px`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width, height })
    for (const path of ['/settings/sections/1', '/settings/contact']) {
      await open(page, path)
      await reportSafeArea(page, { bottom })
      const fields = page.locator('form').locator('input:not([aria-hidden=true]), textarea, [role=checkbox], [role=radio]')
      await fields.first().focus()
      const last = fields.last()
      const covered: string[] = []
      const steps = await page.locator('form').locator('input, textarea, button, a').count()
      for (let step = 0; step < steps; step++) {
        const focus = await page.evaluate(() => {
          const element = document.activeElement!
          const bar = document.querySelector('[data-slot=action-bar]')!
          const above = element.getBoundingClientRect().bottom <= bar.getBoundingClientRect().top
          return { inBar: bar.contains(element), above, html: element.outerHTML.slice(0, 80) }
        })
        if (focus.inBar) break
        if (!focus.above) covered.push(focus.html)
        if (await last.evaluate((element) => element === document.activeElement)) break
        await page.keyboard.press('Tab')
      }
      expect(covered, path).toEqual([])
      await expect(last, path).toBeFocused()
    }
  })
}
