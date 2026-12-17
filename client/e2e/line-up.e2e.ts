/// <reference lib="dom" />
import { AxeBuilder } from '@axe-core/playwright'
import { chosenChips, expectFill, pageColour, tokenColour, unchosenChips } from './fill.ts'
import { expect, test, type Page } from './fixtures.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US', storageState: session })

function isoDay(offset: number): string {
  const day = new Date()
  day.setDate(day.getDate() + offset)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

/** Waits until no finite CSS transition or animation runs any more, so that axe sees the final colors. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const running = () =>
      document.getAnimations().filter((animation) => animation.playState === 'running' && animation.effect?.getComputedTiming().endTime !== Infinity)
    while (running().length > 0) {
      await Promise.allSettled(running().map((animation) => animation.finished))
    }
  })
}

async function violations(page: Page): Promise<string[]> {
  await settle(page)
  const results = await new AxeBuilder({ page }).analyze()
  return results.violations.map((violation) => `${violation.id}: ${violation.help}`)
}

/** Whether the page scrolls only vertically at a width of the viewport with the text at a size, once the fonts of the client have loaded. */
async function fits(page: Page, width: number, textSize: string): Promise<boolean> {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, textSize)
  await page.evaluate(() => document.fonts.ready)
  const fitting = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  return fitting
}

/** Checks a page at 320 px, at 390 px with the text at 200 % and in light and dark. */
async function checkPage(page: Page, name: string): Promise<void> {
  expect(await fits(page, 320, ''), `${name} at 320 px`).toBe(true)
  expect(await fits(page, 390, '200%'), `${name} at 390 px with text at 200 %`).toBe(true)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    expect(await violations(page), `${name} in ${colorScheme} mode`).toEqual([])
  }
  await page.emulateMedia({ colorScheme: 'light' })
}

async function edgesInForcedColours(page: Page, selector: string): Promise<boolean> {
  await page.emulateMedia({ forcedColors: 'active' })
  const edges = await page.locator(selector).evaluateAll((elements) =>
    elements.filter((element) => element.getBoundingClientRect().width > 0).map((element) => getComputedStyle(element).borderTopWidth),
  )
  await page.emulateMedia({ forcedColors: 'none' })
  return edges.length > 0 && edges.every((edge) => edge !== '0px')
}

async function wholeInside(page: Page, text: string): Promise<boolean> {
  return page
    .getByText(text, { exact: false })
    .first()
    .evaluate((element) => {
      const box = element.getBoundingClientRect()
      return box.left >= 0 && box.right <= document.documentElement.clientWidth && element.scrollWidth <= element.clientWidth + 1
    })
}

async function created<T>(response: Promise<{ ok: () => boolean; json: () => Promise<unknown> }>): Promise<T> {
  const answer = await response
  expect(answer.ok()).toBe(true)
  return (await answer.json()) as T
}

const longName = 'L'.repeat(100)

async function view(page: Page, width: number, textSize: string): Promise<void> {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, textSize)
  await page.evaluate(() => document.fonts.ready)
}

test('line-up of a project with sixty members, its page and the overview of a gathering in it', async ({ page }) => {
  test.slow()
  const sections = [
    await created<{ id: number }>(page.request.post('/api/sections', { data: { name: 'Soprano' } })),
    await created<{ id: number }>(page.request.post('/api/sections', { data: { name: 'Alto' } })),
    await created<{ id: number }>(page.request.post('/api/sections', { data: { name: 'Tenor' } })),
  ]
  const bass = await created<{ id: number }>(page.request.post('/api/sections', { data: { name: 'Bass' } }))
  const memberIds: number[] = []
  for (let index = 0; index < 60; index++) {
    const member = await created<{ id: number }>(
      page.request.post('/api/members', {
        data: { firstName: `Singer${index}`, lastName: index === 0 ? longName : `Member${index}`, mail: `line-up-${index}@example.org`, language: 'en', sectionId: sections[index % 3]!.id },
      }),
    )
    memberIds.push(member.id)
  }
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: 'Weihnachtsoratorium' } }))
  const other = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: `P${'a'.repeat(99)}` } }))
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Probe', places: ['Wernigerode'], firstDay: isoDay(10), lastDay: isoDay(12), projectIds: [project.id] } }),
  )
  await created(page.request.post(`/api/projects/${project.id}/line-up`, { data: { memberIds: memberIds.slice(0, 59) } }))
  const nobody = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Niemand', places: ['Wernigerode'], firstDay: isoDay(30), lastDay: isoDay(30), projectIds: [other.id] } }),
  )

  const free = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Frei', places: ['Wernigerode'], firstDay: isoDay(20), lastDay: isoDay(20), projectIds: [] } }),
  )
  await page.goto(`/gatherings/${free.id}/invite`)
  await page.getByRole('button', { name: /Apply a preselection/ }).click()
  await expect(page.getByRole('option', { name: /^All active members/ })).toBeVisible()
  await page.emulateMedia({ forcedColors: 'active' })
  const separators = await page.locator('[data-slot="command-separator"]').evaluateAll((elements) =>
    elements.map((element) => {
      const list = element.closest('[data-slot="command"]')!
      return { height: Math.round(element.getBoundingClientRect().height), visible: getComputedStyle(element).backgroundColor !== getComputedStyle(list).backgroundColor }
    }),
  )
  await page.emulateMedia({ forcedColors: 'none' })
  expect(separators.length, 'separators of the preselection').toBeGreaterThan(0)
  for (const separator of separators) expect(separator, 'separator of the preselection in forced colours').toEqual({ height: 1, visible: true })
  await page.keyboard.press('Escape')

  await page.goto(`/projects/${project.id}`)
  await expect(page.getByRole('heading', { level: 2, name: 'Line-up (59)' })).toBeVisible()
  const groups = page.getByRole('region', { name: 'Line-up (59)' }).getByRole('heading', { level: 3 })
  await expect(groups).toHaveCount(3)
  const tops = await groups.evaluateAll((headings) => headings.map((heading) => heading.getBoundingClientRect().top))
  expect(new Set(tops).size, 'groups side by side at 1280 px').toBe(1)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await page.getByRole('button', { name: 'Soprano, 20 in the line-up' }).click()
  expect(await wholeInside(page, longName), 'long name in the opened group at 390 px with text at 200 %').toBe(true)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  await page.setViewportSize({ width: 320, height: 844 })
  await expect(page.getByRole('listitem').filter({ hasText: longName })).toContainText('1 pending')
  expect(await wholeInside(page, longName), 'long name and its counts in the opened group at 320 px').toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'opened group at 320 px').toBe(true)
  await page.setViewportSize({ width: 1280, height: 800 })
  await checkPage(page, 'page of the project')

  await page.goto(`/projects/${project.id}/line-up?gathering=${gathering.id}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Line-up of Weihnachtsoratorium' })).toBeVisible()
  await page.getByRole('checkbox', { name: /Singer59 / }).check()
  await checkPage(page, 'page "Edit line-up"')
  expect(await fits(page, 640, ''), 'page "Edit line-up" at 640 px').toBe(true)
  expect(await edgesInForcedColours(page, '[data-slot="checkbox"]'), 'check boxes in forced colours').toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await page.route('**/api/projects/*/line-up', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 500 }) : route.fallback()))
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Something went wrong. Try again.' }).first()).toBeVisible()
  await page.unroute('**/api/projects/*/line-up')
  await page.getByRole('checkbox').last().focus()
  const bar = await page.getByRole('button', { name: 'Save' }).evaluate((button) => button.parentElement!.parentElement!.getBoundingClientRect().top)
  const box = await page.getByRole('checkbox').last().boundingBox()
  expect(box!.y + box!.height, 'focused check box above the bar').toBeLessThanOrEqual(bar)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('[data-slot="alert"]', { hasText: 'Line-up saved. One joined and is not notified yet.' })).toBeFocused()

  await expect(page.getByRole('button', { name: 'Notify 60 members' })).toBeVisible()
  await checkPage(page, 'overview of a gathering in a project')
  await page.getByRole('button', { name: 'Notify 60 members' }).click()
  await expect(page.getByRole('button', { name: 'Back' })).toBeFocused()
  await page.getByRole('button', { name: 'Show names' }).click()
  expect(
    await page.getByRole('dialog').evaluate((dialog) => dialog.getBoundingClientRect().top >= 0 && dialog.getBoundingClientRect().bottom <= window.innerHeight),
    'dialog with every name inside the window',
  ).toBe(true)
  await checkPage(page, 'dialog "Notify members"')
  expect(await edgesInForcedColours(page, '[role="dialog"] button[data-variant="outline"]'), 'buttons of the dialog in forced colours').toBe(true)
  await page.keyboard.press('Escape')

  await page.goto(`/gatherings/${nobody.id}`)
  await expect(page.getByRole('heading', { level: 2, name: 'Nobody at this gathering yet' })).toBeVisible()
  await checkPage(page, 'gathering in a project without members')
  expect(await edgesInForcedColours(page, 'a[data-variant="outline"]'), 'links of "Add member" in forced colours').toBe(true)

  await page.request.post(`/api/projects/${other.id}/line-up`, { data: { memberIds: [memberIds[1]] } })
  const shared = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Beide', places: ['Wernigerode'], firstDay: isoDay(40), lastDay: isoDay(40), projectIds: [project.id, other.id] } }),
  )
  await page.goto(`/gatherings/${shared.id}`)
  await expect(page.getByRole('link', { name: `Add member to P${'a'.repeat(99)}` })).toBeVisible()
  await checkPage(page, 'gathering in two projects')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  expect(await wholeInside(page, `Add member to P${'a'.repeat(99)}`), 'long project name inside its link').toBe(true)

  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`/gatherings/new?project=${other.id}`)
  const preview = page.locator('[data-slot="projects-preview"]')
  await expect(preview).toHaveText(`One member of the line-up of P${'a'.repeat(99)} stands at this gathering after saving.`)
  for (const [width, textSize] of [
    [320, ''],
    [390, '200%'],
  ] as const) {
    await page.setViewportSize({ width, height: 844 })
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size
    }, textSize)
    await page.evaluate(() => document.fonts.ready)
    expect(
      await preview.evaluate((element) => {
        const bounds = element.getBoundingClientRect()
        return bounds.left >= 0 && bounds.right <= document.documentElement.clientWidth && element.scrollWidth <= element.clientWidth + 1
      }),
      `long project name inside the preview at ${width} px`,
    ).toBe(true)
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await checkPage(page, 'form of a gathering with the preview of the projects')
  expect(await edgesInForcedColours(page, '[data-slot="projects-preview"]'), 'edge of the preview in forced colours').toBe(true)

  await view(page, 1280, '')

  const takenIds: number[] = []
  for (let index = 0; index < 3; index++) {
    const member = await created<{ id: number }>(
      page.request.post('/api/members', {
        data: { firstName: `Taken${index}`, lastName: index === 0 ? longName : `Out${index}`, mail: `taken-out-${index}@example.org`, language: 'en', sectionId: bass.id },
      }),
    )
    takenIds.push(member.id)
  }
  const passion = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: 'Passion' } }))
  const voiceTest = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: `S${'t'.repeat(99)}`, places: ['Wernigerode'], firstDay: isoDay(10), lastDay: isoDay(12), projectIds: [passion.id] } }),
  )
  await created(page.request.post(`/api/projects/${passion.id}/line-up`, { data: { memberIds: takenIds } }))
  const lineUp = await created<{ invitationId: number; memberId: number }[]>(page.request.get(`/api/gatherings/${voiceTest.id}/line-up`))
  const invitationOf = (memberId: number) => lineUp.find((member) => member.memberId === memberId)!.invitationId

  await page.goto(`/projects/${passion.id}/members/${takenIds[0]}`)
  await expect(page.getByRole('heading', { level: 1, name: `Taken0 ${longName} in Passion` })).toBeVisible()
  await page.getByRole('button', { name: 'Remove from the line-up' }).click()
  await page.getByRole('button', { name: 'Pause the time' }).click()
  await checkPage(page, 'page of one member in a project during the withdraw period')
  await view(page, 390, '200%')
  expect(await wholeInside(page, `Taken0 ${longName} in Passion`), 'long name in the heading at 390 px with text at 200 %').toBe(true)
  const buttonTops = await page
    .getByRole('button', { name: /Withdraw removal|Let the time run/ })
    .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().top))
  expect(new Set(buttonTops).size, 'buttons below each other at 390 px with text at 200 %').toBe(2)
  await view(page, 1280, '')
  await page.emulateMedia({ forcedColors: 'active' })
  expect(await page.locator('.animate-drain').evaluate((drain) => getComputedStyle(drain).display), 'bar hidden in forced colours').toBe('none')
  await page.emulateMedia({ forcedColors: 'none' })
  await page.getByRole('button', { name: 'Withdraw removal' }).click()
  await expect(page.getByText(`Taken0 ${longName} stays in the line-up.`)).toBeVisible()

  await page.goto(`/gatherings/${voiceTest.id}/invitations/${invitationOf(takenIds[0]!)}`)
  await expect(page.getByRole('heading', { level: 2, name: 'This gathering' })).toBeVisible()
  await checkPage(page, 'section "This gathering"')
  await view(page, 390, '200%')
  expect(await wholeInside(page, `link to this gathering stops working. Taken0 ${longName}`), 'long name in the section at 390 px with text at 200 %').toBe(true)
  await view(page, 1280, '')
  expect(await edgesInForcedColours(page, 'section button[data-variant="outline"]'), 'buttons of the section in forced colours').toBe(true)

  await created(page.request.post(`/api/gatherings/${voiceTest.id}/line-up`, { data: { takeOff: [invitationOf(takenIds[0]!), invitationOf(takenIds[1]!)] } }))
  await page.goto(`/gatherings/${voiceTest.id}`)
  await expect(page.getByRole('heading', { level: 3, name: 'Taken out (2)' })).toBeVisible()
  await checkPage(page, 'overview with the list "Taken out"')
  await view(page, 320, '')
  expect(await wholeInside(page, `Taken0 ${longName}`), 'long name in the list "Taken out" at 320 px').toBe(true)
  expect(
    await page.getByRole('button', { name: `Take back Taken0 ${longName}` }).evaluate((button) => {
      const bounds = button.getBoundingClientRect()
      const card = button.closest('section')!.getBoundingClientRect()
      return bounds.left >= card.left && bounds.right <= card.right
    }),
    '"Take back" inside the section at 320 px',
  ).toBe(true)
  await view(page, 1280, '')
  expect(await edgesInForcedColours(page, 'li button[data-variant="outline"]'), '"Take back" in forced colours').toBe(true)

  await page.goto(`/gatherings/${voiceTest.id}/line-up`)
  await expect(page.getByRole('heading', { level: 1, name: `Line-up at S${'t'.repeat(99)}` })).toBeVisible()
  await checkPage(page, 'page "Line-up at this gathering"')
  expect(await edgesInForcedColours(page, '[data-slot="checkbox"]'), 'check boxes in forced colours').toBe(true)
  await view(page, 390, '200%')
  expect(await wholeInside(page, `Taken0 ${longName}`), 'long name in its row at 390 px with text at 200 %').toBe(true)
  expect(await wholeInside(page, 'Clear all ticks'), '"Clear all ticks" inside the page at 390 px with text at 200 %').toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'no horizontal scrolling').toBe(true)
  await page.getByRole('checkbox').last().focus()
  const lineUpBar = await page.getByRole('button', { name: 'Save' }).evaluate((button) => button.parentElement!.parentElement!.getBoundingClientRect().top)
  const lineUpBox = await page.getByRole('checkbox').last().boundingBox()
  expect(lineUpBox!.y + lineUpBox!.height, 'focused check box above the bar').toBeLessThanOrEqual(lineUpBar)
})

test('line-up without sections of a project with a long name', async ({ page }) => {
  const name = 'W'.repeat(100)
  const memberIds: number[] = []
  for (let index = 0; index < 5; index++) {
    const member = await created<{ id: number }>(
      page.request.post('/api/members', { data: { firstName: `Solo${index}`, lastName: `Voice${index}`, mail: `solo-${index}@example.org`, language: 'en' } }),
    )
    memberIds.push(member.id)
  }
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name } }))
  await created(page.request.post(`/api/projects/${project.id}/line-up`, { data: { memberIds } }))

  for (const ensemble of ['without sections', 'with sections'] as const) {
    await page.unroute('**/api/sections')
    await page.route('**/api/sections', (route) => route.fulfill({ json: ensemble === 'with sections' ? [{ id: 0, name: 'Solo' }] : [] }))
    await page.goto(`/projects/${project.id}`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    const lineUp = page.getByRole('region', { name: 'Line-up (5)' })
    await expect(lineUp).toBeVisible()
    await expect(lineUp.getByRole('heading', { level: 3 }), `groups in an ensemble ${ensemble}`).toHaveCount(ensemble === 'without sections' ? 0 : 1)
    for (const [width, textSize] of [
      [320, ''],
      [390, '200%'],
    ] as const) {
      const at = `at ${width} px with text at ${textSize || '100%'} in an ensemble ${ensemble}`
      await view(page, width, textSize)
      expect(await wholeInside(page, name), `name of the project ${at}`).toBe(true)
      for (let index = 0; index < 5; index++) {
        expect(await wholeInside(page, `Solo${index} Voice${index}`), `name of a member ${at}`).toBe(true)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `page ${at}`).toBe(true)
    }
    await view(page, 1280, '')
    await checkPage(page, `page of a project with a long name and a line-up without sections in an ensemble ${ensemble}`)
  }
})

/** How far the left and the right edge of the bar at the bottom of a section stand from those of its section, or of the last card of the form that the bar follows, in px, and whether the page scrolls only vertically, at a width of the viewport. */
async function barBeside(page: Page, width: number) {
  await view(page, width, '')
  return page.getByRole('button', { name: 'Save' }).evaluate((save) => {
    const bar = save.parentElement!.parentElement!.getBoundingClientRect()
    const form = save.closest('form')
    const section = (form ? [...form.querySelectorAll('[data-slot=section]')].at(-1)! : save.closest('[data-slot=section]')!).getBoundingClientRect()
    return {
      left: Math.abs(bar.left - section.left),
      right: Math.abs(bar.right - section.right),
      fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    }
  })
}

test('bar at the bottom of a section lines up with its section at 390 px, 600 px and 1280 px', async ({ page }) => {
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: 'Bar check' } }))
  const section = await created<{ id: number }>(page.request.post('/api/sections', { data: { name: 'Bar check' } }))
  for (const [name, path] of [
    ['line-up of a project', `/projects/${project.id}/line-up`],
    ['form of a section', `/settings/sections/${section.id}`],
  ] as const) {
    await page.goto(path)
    for (const width of [390, 600, 1280]) {
      const { left, right, fits: scrollsOnlyVertically } = await barBeside(page, width)
      expect(left, `left edge of the bar of the ${name} at ${width} px`).toBeLessThanOrEqual(1)
      expect(right, `right edge of the bar of the ${name} at ${width} px`).toBeLessThanOrEqual(1)
      expect(scrollsOnlyVertically, `page of the ${name} at ${width} px scrolls only vertically`).toBe(true)
    }
  }
})

/** The widths of the grid of the summary of the overview, of its columns and of the gap between them, in px, at a width of the viewport. */
async function summaryColumns(page: Page, width: number) {
  await view(page, width, '')
  return page.getByRole('region', { name: 'Responses' }).evaluate((summary) => {
    const style = getComputedStyle(summary)
    const grid = summary.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    return { grid, columns: style.gridTemplateColumns.split(' ').map(parseFloat), gap: parseFloat(style.columnGap) }
  })
}

test('overview summary splits its grid into a side column of 12rem to 40 % and a left column of at least its minimum width', async ({ page }) => {
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Spaltenprobe', places: ['Wernigerode'], firstDay: isoDay(15), lastDay: isoDay(16), projectIds: [] } }),
  )
  const member = await created<{ id: number }>(
    page.request.post('/api/members', { data: { firstName: 'Spalte', lastName: 'Probe', mail: 'column-check@example.org', language: 'en' } }),
  )
  await created(page.request.post(`/api/gatherings/${gathering.id}/invitations`, { data: { memberIds: [member.id] } }))
  await page.goto(`/gatherings/${gathering.id}`)
  await expect(page.getByRole('region', { name: 'Responses' })).toBeVisible()
  const rem = 16
  for (const [width, minimumLeft] of [
    [704, 21],
    [768, 23],
  ] as const) {
    const { grid, columns, gap } = await summaryColumns(page, width)
    expect(columns, `two columns at ${width} px`).toHaveLength(2)
    const [left, side] = columns as [number, number]
    expect(side, `side column at ${width} px`).toBeLessThanOrEqual(grid * 0.4 + 0.5)
    expect(side, `side column at ${width} px`).toBeGreaterThanOrEqual(12 * rem)
    expect(Math.abs(left + gap + side - grid), `columns and gap fill the grid at ${width} px`).toBeLessThanOrEqual(1)
    expect(left, `left column at ${width} px`).toBeGreaterThanOrEqual(minimumLeft * rem)
  }
  const { grid, columns, gap } = await summaryColumns(page, 1280)
  expect(columns).toHaveLength(2)
  const [left, side] = columns as [number, number]
  expect(side, 'side column at 1280 px').toBeLessThanOrEqual(Math.min(grid * 0.4 + 0.5, 26 * rem))
  expect(side, 'side column at 1280 px').toBeGreaterThanOrEqual(12 * rem)
  expect(Math.abs(left + gap + side - grid), 'columns and gap fill the grid at 1280 px').toBeLessThanOrEqual(1)
})

test('check before a gathering with an invited member joins a project with a long name', async ({ page }) => {
  const name = `J${'o'.repeat(99)}`
  const member = await created<{ id: number }>(
    page.request.post('/api/members', { data: { firstName: 'Invited', lastName: longName, mail: 'invited-before-joining@example.org', language: 'en' } }),
  )
  await created(page.request.post('/api/projects', { data: { name } }))
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Vorher', places: ['Wernigerode'], firstDay: isoDay(50), lastDay: isoDay(50), projectIds: [] } }),
  )
  await created(page.request.post(`/api/gatherings/${gathering.id}/invitations`, { data: { memberIds: [member.id] } }))

  await page.goto(`/gatherings/${gathering.id}/edit`)
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Vorher')
  const more = page.getByRole('button', { name: /^More projects/ })
  if (await more.isVisible()) await more.click()
  await page.getByRole('checkbox', { name }).check()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check the change' })).toBeVisible()
  for (const [width, textSize] of [
    [320, ''],
    [390, '200%'],
  ] as const) {
    const at = `at ${width} px with text at ${textSize || '100%'}`
    await view(page, width, textSize)
    expect(await wholeInside(page, `Vorher joins ${name}.`), `name of the project in the step ${at}`).toBe(true)
    expect(await wholeInside(page, `Invited ${longName}`), `name of the member in the step ${at}`).toBe(true)
    expect(await wholeInside(page, 'Back to the form'), `"Back to the form" ${at}`).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `step ${at}`).toBe(true)
  }
  await view(page, 1280, '')
  await checkPage(page, 'step "Check the change"')
})

test('controls of the overview take the page colour and those of "Edit line-up" keep the card colour', async ({ page }) => {
  const section = await created<{ id: number }>(page.request.post('/api/sections', { data: { name: 'Fill check' } }))
  const member = await created<{ id: number }>(
    page.request.post('/api/members', { data: { firstName: 'Fill', lastName: 'Check', mail: 'fill-check@example.org', language: 'en', sectionId: section.id } }),
  )
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: 'Fill check' } }))
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Füllprobe', places: ['Wernigerode'], firstDay: isoDay(25), lastDay: isoDay(25), projectIds: [project.id] } }),
  )
  await created(page.request.post(`/api/projects/${project.id}/line-up`, { data: { memberIds: [member.id] } }))

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/gatherings/${gathering.id}`)
  const moreFilters = page.getByRole('button', { name: /^More filters/ })
  await moreFilters.click()
  await expect(page.getByRole('toolbar', { name: 'Sections' })).toBeVisible()
  await page.mouse.move(0, 0)
  const chips = page.locator('main').locator('[data-slot="radio-group-chip"], [data-slot="toggle-group-item"]')
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    const background = await pageColour(page)
    await expectFill(page.getByRole('searchbox', { name: 'Search name' }), background, `search field of the overview in ${colorScheme} mode`)
    await expectFill(moreFilters, background, `expanded trigger "More filters" in ${colorScheme} mode`)
    await expectFill(chips.and(page.locator(unchosenChips)), background, `chip of the overview not chosen in ${colorScheme} mode`)
    await expectFill(chips.and(page.locator(chosenChips)), await tokenColour(page, '--selected'), `chosen chip of the overview in ${colorScheme} mode`)
    for (const select of ['Sort by', 'Group by']) {
      await expectFill(page.getByLabel(select), background, `select "${select}" in ${colorScheme} mode`)
    }
  }

  await page.goto(`/projects/${project.id}/line-up`)
  await expect(page.getByRole('heading', { level: 1, name: 'Line-up of Fill check' })).toBeVisible()
  await page.mouse.move(0, 0)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    const card = await tokenColour(page, '--card')
    expect(card, `card differs from the page in ${colorScheme} mode`).not.toBe(await pageColour(page))
    await expectFill(page.getByRole('searchbox', { name: 'Search members by name' }), card, `search field of "Edit line-up" in ${colorScheme} mode`)
    await expectFill(page.locator('main').locator(`[data-slot="radio-group-chip"]:is(${unchosenChips})`), card, `chip of "Edit line-up" not chosen in ${colorScheme} mode`)
  }
  await page.emulateMedia({ colorScheme: 'light' })
})
