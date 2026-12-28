/// <reference lib="dom" />
import { AxeBuilder } from '@axe-core/playwright'
import { isoDay } from './data.ts'
import { expect, test, type Locator, type Page } from './fixtures.ts'
import { linkInNewMail, mailsTo } from './mailpit.ts'
import { untilSettled } from './settled.ts'

test.use({ locale: 'en-US' })

/** The mail address of the organizer, who is the one member this test invites and reads mail for. */
const organizer = 'organizer@example.org'

/** Whether a member belongs to this test. Tests that run at the same time add members of their own. */
function ownMember(member: Member): boolean {
  return member.mail === organizer || member.mail === 'grace@example.org' || /^singer\d+@example\.org$/.test(member.mail)
}

/** Opens the calendar of a day field, turns to the month of an ISO day and picks it. */
async function pickDay(page: Page, label: string, day: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${label} (Choose a day|\\w{3}, )`) }).click()
  const grid = page.locator(`[role="grid"][aria-label="${label}"]`)
  await expect(grid).toBeVisible()
  const button = grid.locator(`[data-day="${day}"]:not([data-outside]) button`)
  const nextMonth = page.locator('[data-slot="popover-content"]', { has: grid }).getByRole('button', { name: 'Go to the Next Month' })
  for (let month = 0; month < 3 && !(await button.isVisible()); month++) {
    await nextMonth.click()
  }
  await button.click()
  await expect(grid).toBeHidden()
}

/** Waits until no finite CSS transition or animation runs any more, so that axe sees the final colors after a change of the color scheme. A transition that a newer one replaces rejects its promise, so the check repeats until none is left. Finished and paused animations do not count. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const running = () =>
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState === 'running' && animation.effect?.getComputedTiming().endTime !== Infinity,
        )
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

/** Whether the page fits a phone 390 px wide with the text at 200 % without scrolling sideways. Measures only once the fonts of the client have loaded, so that no font of the system decides the widths of text. */
async function reflowsAt200Percent(page: Page): Promise<boolean> {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await untilSettled(page)
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  await page.setViewportSize({ width: 1280, height: 720 })
  return fits
}

/** Whether the first section of the page runs from edge to edge of the screen, or is a card with four edges, at a width of the viewport. */
async function sectionShape(page: Page, width: number): Promise<'edge to edge' | 'card' | 'neither'> {
  await page.setViewportSize({ width, height: 844 })
  await untilSettled(page)
  const shape = await page.locator('[data-slot="section"]').first().evaluate((section) => {
    const style = getComputedStyle(section)
    const box = section.getBoundingClientRect()
    const sides = [style.borderLeftWidth, style.borderRightWidth, style.borderTopWidth, style.borderBottomWidth]
    if (box.left === 0 && box.right === document.body.getBoundingClientRect().right && sides[0] === '0px' && sides[1] === '0px') return 'edge to edge'
    if (box.left > 0 && sides.every((side) => side === '1px') && style.borderTopLeftRadius === '12px') return 'card'
    return 'neither'
  })
  await page.setViewportSize({ width: 1280, height: 720 })
  return shape
}

/** Elements that carry an alert colour where the rules forbid it. An alert colour may only colour the surface and the edge of an alert, a sign and the edge of an invalid field. */
async function alertColourLeaks(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const resolve = (token: string) => {
      const probe = document.createElement('div')
      probe.style.color = `var(${token})`
      document.body.append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    }
    const alertColours = new Set(['--destructive', '--destructive-soft', '--warning', '--warning-soft', '--success', '--success-soft'].map(resolve))
    const leaks: string[] = []
    for (const element of document.body.querySelectorAll('*')) {
      const style = getComputedStyle(element)
      const isAlert = element.matches('[data-slot="alert"]')
      const isSign = element.closest('[data-slot="alert"] svg, [data-slot="field-error"] svg, [data-slot="sign"]') !== null
      const isInvalid = element.matches('[aria-invalid="true"]')
      const edges = ['Top', 'Right', 'Bottom', 'Left']
        .filter((side) => style.getPropertyValue(`border-${side.toLowerCase()}-width`) !== '0px')
        .map((side) => style.getPropertyValue(`border-${side.toLowerCase()}-color`))
      const found = [
        ...(isSign ? [] : [style.color]),
        ...(isAlert ? [] : [style.backgroundColor]),
        ...(isAlert || isInvalid ? [] : edges),
      ].filter((color) => alertColours.has(color))
      if (found.length > 0) leaks.push(`${element.tagName.toLowerCase()}.${String(element.getAttribute('class')).slice(0, 80)}`)
    }
    return leaks
  })
}

/** Invites the active members of this test not invited yet from the overview of a gathering, ticked by name, through the choice and its check. */
async function inviteOwnMembers(page: Page): Promise<void> {
  const own = ((await (await page.request.get('/api/members')).json()) as Member[]).filter((member) => member.active && ownMember(member))
  await page.getByRole('link', { name: /^Invite (more )?members$/ }).click()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
  let ticked = 0
  for (const member of own) {
    const box = page.getByRole('checkbox', { name: new RegExp(`^${member.firstName} ${member.lastName}\\b`) })
    if ((await box.count()) === 0) continue
    await box.check()
    ticked++
  }
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: /^Send/ }).click()
  await expect(page.getByText(ticked === 1 ? 'One member invited.' : `${ticked} members invited.`)).toBeVisible()
}

/** Creates a gathering from one day to another, counted from today, and invites the active members of this test. Returns the mails to the organizer before the invitation, so that the link of the new one can be told apart. */
async function createAndInvite(page: Page, title: string, firstDay: number, lastDay: number): Promise<Set<string>> {
  await page.goto('/gatherings/new')
  await page.getByLabel('Title').fill(title)
  await page.getByRole('textbox', { name: 'Places' }).fill('Drübeck Abbey')
  await pickDay(page, 'First day', isoDay(firstDay))
  await pickDay(page, 'Last day', isoDay(lastDay))
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  const before = await mailsTo(organizer)
  await inviteOwnMembers(page)
  return before
}

/** The gaps between the labels of the days that show, left to right, each with the next label in the same row. Waits two frames first, so the labels follow the width of the last resize. */
async function labelGaps(page: Page): Promise<number[]> {
  await page.evaluate(() => new Promise((settled) => requestAnimationFrame(() => requestAnimationFrame(settled))))
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-slot="day-labels"]'))
      .filter((labels) => labels.getBoundingClientRect().width > 0)
      .flatMap((labels) => {
        const boxes = Array.from(labels.children).map((label) => label.getBoundingClientRect())
        return boxes.slice(1).map((box, index) => box.left - boxes[index]!.right)
      }),
  )
}

type Member = { id: number; firstName: string; lastName: string; mail: string; language: string; active: boolean; sectionId?: number | null }

async function brokenWords(button: Locator): Promise<string[]> {
  return button.evaluate((element) => {
    const text = [...element.childNodes].find((node) => node.nodeType === Node.TEXT_NODE)!
    return [...text.textContent!.matchAll(/\S+/g)]
      .filter((word) => {
        const range = document.createRange()
        range.setStart(text, word.index)
        range.setEnd(text, word.index + word[0].length)
        return new Set([...range.getClientRects()].map((line) => line.top)).size > 1
      })
      .map(([word]) => word)
  })
}

/** Checks the staffing block: three columns in a wide page, folded with more than 6 sections on a phone at 200 %, no name that overflows, a section of more than 25 members on one page width and the boxes in forced colours. */
async function checkStaffing(page: Page, count: number): Promise<void> {
  const block = page.getByRole('region', { name: 'Staffing', exact: true })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await untilSettled(page)
  await expect(block).toBeVisible()
  const fold = block.getByRole('button', { name: /^Staffing/ })
  await expect(fold, `no fold control at 1280 px with ${count} sections`).toBeHidden()
  const first = block.getByRole('listitem').filter({ hasText: 'Section number 1 of the whole ensemble' })
  const [name, sentence, boxes] = await Promise.all([
    first.getByRole('button').first().boundingBox(),
    first.locator(':scope > span').first().boundingBox(),
    first.locator(':scope > span[aria-hidden="true"]').boundingBox(),
  ])
  expect(name!.x < sentence!.x && sentence!.x < boxes!.x, `name, sentence and boxes in three columns with ${count} sections`).toBe(true)
  const members = await first.locator('[data-slot="staffing-box"]').count()
  expect(members, 'a section of more than 25 members').toBeGreaterThan(25)
  expect(await first.locator(':scope > span[aria-hidden="true"] > span').count(), 'groups of five').toBe(Math.ceil(members / 5))

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await untilSettled(page)
  if (count > 6) {
    await expect(fold).toHaveText(`Staffing${count} sections`)
    await expect(fold, `folded with ${count} sections`).toHaveAttribute('aria-expanded', 'false')
    await fold.click()
  }
  await expect(fold, `unfolded with ${count} sections`).toHaveAttribute('aria-expanded', 'true')
  for (const button of await block.getByRole('button', { name: /filter list$/ }).all()) {
    expect(await button.evaluate((element) => element.scrollWidth <= element.clientWidth), `name without overflow with ${count} sections`).toBe(true)
    expect(await brokenWords(button), `words broken inside with ${count} sections`).toEqual([])
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    `staffing with ${count} sections at 390 px and 200 %`,
  ).toBe(true)

  const firstName = block.getByRole('button', { name: /filter list$/ }).first()
  await firstName.focus()
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await untilSettled(page)
  await expect(fold, 'fold control hidden after widening').toBeHidden()
  await expect(firstName, 'focus kept across the breakpoint').toBeFocused()
  await page.setViewportSize({ width: 390, height: 844 })

  await page.emulateMedia({ forcedColors: 'active' })
  type BoxStyle = { color: string; image: string; edge: string }
  const styles: Record<string, BoxStyle> = await block.locator('[data-slot="staffing-box"]').evaluateAll((elements) =>
    Object.fromEntries(
      elements.map((element) => {
        const style = getComputedStyle(element)
        return [element.getAttribute('data-status') ?? '', { color: style.backgroundColor, image: style.backgroundImage, edge: style.borderTopColor }]
      }),
    ),
  )
  expect(styles.accepted!.color, 'accepted box in forced colours').toBe(styles.accepted!.edge)
  expect(styles.tentative!.image, 'tentative box keeps its hatching').toContain('repeating-linear-gradient(135deg')
  expect(styles.declined!.image, 'declined box keeps its stripes').toContain('repeating-linear-gradient(90deg')
  await page.emulateMedia({ forcedColors: 'none' })
  await page.evaluate(() => localStorage.removeItem('adunata.staffing-open'))
}

/** Adds 13 sections with long names, puts every own member into one of the first four, invites 26 more members of the first one and checks the overview with 13 and then with 4 sections. */
async function showSectionsInOverview(page: Page, overview: string): Promise<void> {
  const names = Array.from({ length: 13 }, (_, index) => `Section number ${index + 1} of the whole ensemble`)
  const sections: { id: number; name: string }[] = []
  for (const name of names) {
    const response = await page.request.post('/api/sections', { data: { name } })
    expect(response.status(), `add ${name}`).toBe(201)
    sections.push((await response.json()) as { id: number; name: string })
  }
  const members = ((await (await page.request.get('/api/members')).json()) as Member[]).filter(ownMember)
  for (const [index, member] of members.entries()) {
    const response = await page.request.put(`/api/members/${member.id}`, { data: { ...member, sectionId: sections[index % 4]!.id } })
    expect(response.ok(), `section of ${member.firstName}`).toBe(true)
  }
  const singers: number[] = []
  for (let number = 1; number <= 26; number++) {
    const response = await page.request.post('/api/members', {
      data: { firstName: 'Singer', lastName: `${number}`, mail: `singer${number}@example.org`, language: 'en', sectionId: sections[0]!.id },
    })
    expect(response.status(), `add singer ${number}`).toBe(201)
    singers.push(((await response.json()) as Member).id)
  }
  const gathering = new URL(overview).pathname.split('/').pop()
  const invited = await page.request.post(`/api/gatherings/${gathering}/invitations`, { data: { memberIds: singers } })
  expect(invited.ok(), 'invite the singers').toBe(true)
  for (const own of [13, 4]) {
    if (own === 4) {
      for (const section of sections.slice(4)) await page.request.delete(`/api/sections/${section.id}`)
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = ''
    })
    await page.setViewportSize({ width: 1280, height: 800 })
    await untilSettled(page)
    const loaded = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/overview'))
    await page.goto(overview)
    const count = ((await (await loaded).json()) as { sections: unknown[] }).sections.length
    expect(count, `own ${own} sections and those of tests that run at the same time`).toBeGreaterThanOrEqual(own)
    const rows = page
      .locator('main li:not([aria-hidden="true"])')
      .filter({ has: page.getByRole('link', { name: /^(Ada Lovelace|Grace Hopper|Singer \d+)$/ }) })
    await expect(rows.first()).toBeVisible()
    await page.getByRole('combobox', { name: 'Group by' }).click()
    await page.getByRole('option', { name: 'Status' }).click()
    const first = rows.first()
    const [name, section, status] = await Promise.all([
      first.getByRole('link').first().boundingBox(),
      first.getByText(/^Section number/).boundingBox(),
      first.locator(':scope > span').nth(1).boundingBox(),
    ])
    expect(name!.x < section!.x && section!.x < status!.x, `name, section and status side by side with ${count} sections`).toBe(true)
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    await untilSettled(page)
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await untilSettled(page)
      for (const row of await rows.all()) {
        await expect(row.getByText(/^Section number/), `section in each row at ${width} px with ${count} sections`).toBeVisible()
      }
      for (const label of ['Sort by', 'Group by']) {
        const control = page.getByRole('combobox', { name: label })
        await control.scrollIntoViewIfNeeded()
        await expect(control, `${label} at ${width} px and 200 %`).toBeInViewport({ ratio: 1 })
        expect(
          await control.locator('[data-slot="select-value"]').evaluate((value) => value.scrollWidth <= value.clientWidth),
          `${label} complete at ${width} px and 200 %`,
        ).toBe(true)
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
        `overview with ${count} sections at ${width} px and 200 %`,
      ).toBe(true)
    }
    await checkStaffing(page, count)
  }
}

/** Checks that a line shows its whole text inside the screen and that the page scrolls only vertically, at 390 px with the text at 200 % and at 320 px. Restores viewport and text size afterwards, also when a check fails, unless the page has closed. */
async function expectWholeLineOnNarrowScreens(page: Page, line: Locator, label: string): Promise<void> {
  const viewport = page.viewportSize()
  try {
    for (const [width, fontSize] of [
      [390, '200%'],
      [320, ''],
    ] as const) {
      await page.setViewportSize({ width, height: 844 })
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size
      }, fontSize)
      await untilSettled(page)
      await expect(line, `${label} at ${width} px`).toBeVisible()
      expect(await line.evaluate((element) => element.scrollWidth <= element.clientWidth), `${label} in full at ${width} px`).toBe(true)
      const box = await line.boundingBox()
      expect(box!.x >= 0 && box!.x + box!.width <= width, `${label} inside the screen at ${width} px`).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${label} without sideways scrolling at ${width} px`).toBe(true)
    }
  } finally {
    if (!page.isClosed()) {
      await page.evaluate(() => {
        document.documentElement.style.fontSize = ''
      })
      if (viewport) await page.setViewportSize(viewport)
    }
  }
}

test('organizer invites and a member answers through the personal link',async ({ page, context }) => {
  test.slow()
  const beforeSignIn = await mailsTo(organizer)
  await page.goto('/sign-in')
  await page.getByLabel('Mail address').fill(organizer)
  await page.getByRole('button', { name: 'Send sign-in link' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check your inbox' })).toBeFocused()
  await page.goto(await linkInNewMail('sign-in', organizer, beforeSignIn))
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Gatherings' })).toBeVisible()
  expect(await alertColourLeaks(page), 'alert colours on the gatherings').toEqual([])
  const accountMenu = page.getByRole('button', { name: 'Account of Ada Lovelace' })
  await expect(accountMenu).toHaveText('Ada Lovelace')
  expect(await reflowsAt200Percent(page), 'header at 200 %').toBe(true)
  await accountMenu.click()
  await expect(page.getByRole('menu')).toBeVisible()
  expect(await violations(page), 'open account menu').toEqual([])
  expect(await page.getByRole('menu').evaluate((menu) => getComputedStyle(menu).animationName)).toBe('none')
  expect(await page.evaluate(() => document.getAnimations().length), 'animations with reduced motion').toBe(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()

  await page.goto('/members/new')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByLabel('First name')).toHaveAttribute('aria-invalid', 'true')
  expect(await alertColourLeaks(page), 'alert colours on the form with errors').toEqual([])
  await page.goto('/gatherings')

  const projects = ['Weihnachtsoratorium'.padEnd(100, 'x'), 'Passion'.padEnd(100, 'y')]
  const projectIds: number[] = []
  for (const name of projects) {
    const created = await page.request.post('/api/projects', { data: { name } })
    expect(created.status(), `create ${name}`).toBe(201)
    projectIds.push(((await created.json()) as { id: number }).id)
  }
  const everyone = ((await (await page.request.get('/api/members')).json()) as Member[]).filter((one) => one.active && ownMember(one)).map((one) => one.id)
  expect((await page.request.post(`/api/projects/${projectIds[0]}/line-up`, { data: { memberIds: everyone } })).status(), 'line-up').toBe(201)
  const partOf = `Part of ${projects[1]} and ${projects[0]}`
  await page.getByRole('link', { name: 'Create gathering' }).click()
  await page.getByLabel('Title').fill('Rehearsal weekend')
  await page.getByRole('textbox', { name: 'Places' }).fill('Drübeck Abbey')
  await pickDay(page, 'First day', isoDay(30))
  await pickDay(page, 'Last day', isoDay(32))
  for (const name of projects) await page.getByRole('checkbox', { name }).check()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Rehearsal weekend' })).toBeVisible()
  const overviewLine = page.locator('main p', { hasText: /^Part of / })
  await expect(overviewLine).toHaveText(partOf)
  await expectWholeLineOnNarrowScreens(page, overviewLine, 'projects on the overview')
  const beforeNotice = await mailsTo(organizer)
  await page.getByRole('button', { name: /^Notify (one member|\d+ members)$/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Notify', exact: true }).click()
  await expect(page.getByText(/^(One member|\d+ members) notified\.$/)).toBeVisible()
  const rehearsalOverview = page.url()
  await page.goto('/gatherings')
  await page.getByRole('radio', { name: 'By date' }).click()
  const listLine = page.locator('main li', { hasText: 'Rehearsal weekend' }).locator('p', { hasText: /^Part of / })
  await expect(listLine).toHaveText(partOf)
  await expectWholeLineOnNarrowScreens(page, listLine, 'projects in the gathering list')
  await page.goto(rehearsalOverview)

  const member = await context.newPage()
  await member.goto(await linkInNewMail('invitation', organizer, beforeNotice))
  await expect(member.getByRole('heading', { level: 1, name: 'Rehearsal weekend' })).toBeVisible()
  const responseLine = member.locator('main p', { hasText: /^Part of / })
  await expect(responseLine).toHaveText(partOf)
  await expectWholeLineOnNarrowScreens(member, responseLine, 'projects on the response page')
  const place = await member.getByText('Drübeck Abbey').evaluate((element) => {
    const style = getComputedStyle(element)
    return { style: style.fontStyle, family: style.fontFamily }
  })
  expect(place).toEqual({ style: 'italic', family: expect.stringContaining('Literata') })
  await member.getByRole('radio', { name: 'Yes', exact: true }).check()
  await member.getByRole('radio', { name: /Only part of the time/ }).check()
  await expect(member.getByLabel('Time of arrival')).toHaveValue('18:00')
  await member.getByRole('radio', { name: 'I offer beds' }).check()
  await member.getByLabel('How many beds?').fill('2')
  await member.getByRole('radio', { name: 'Yes, by car' }).check()
  expect(await reflowsAt200Percent(member), 'open response form at 200 %').toBe(true)
  await member.setViewportSize({ width: 320, height: 844 })
  await member.evaluate(() => {
    document.documentElement.style.fontSize = '150%'
  })
  await untilSettled(member)
  expect(await member.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'open response form at 320 px and 150 %').toBe(true)
  await member.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  await member.setViewportSize({ width: 1280, height: 720 })
  await untilSettled(member)
  await member.getByLabel('How many seats are free, not counting you?').fill('3')
  await member.getByRole('button', { name: 'Save response' }).click()
  await expect(member.getByRole('heading', { level: 2, name: 'Response saved' })).toBeFocused()
  await expect(member.locator('dl')).toContainText('18:00')
  expect(await sectionShape(member, 390), 'section at 390 px').toBe('edge to edge')
  expect(await sectionShape(member, 600), 'section at 600 px').toBe('card')
  expect(await sectionShape(member, 1280), 'section at 1280 px').toBe('card')
  expect(await alertColourLeaks(member), 'alert colours on the response page').toEqual([])

  for (const colorScheme of ['light', 'dark'] as const) {
    await member.emulateMedia({ colorScheme })
    expect(await violations(member), `response form in ${colorScheme} mode`).toEqual([])
    expect(await reflowsAt200Percent(member), `response form at 200 % in ${colorScheme} mode`).toBe(true)
  }

  await page.reload()
  await expect(page.getByRole('link', { name: 'Ada Lovelace' })).toBeVisible()
  await expect(page.getByText('offers 2 beds')).toBeVisible()
  await expect(page.getByText(/car, 3 free seats/)).toBeVisible()
  expect(await alertColourLeaks(page), 'alert colours on the overview').toEqual([])
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    expect(await violations(page), `overview in ${colorScheme} mode`).toEqual([])
    expect(await reflowsAt200Percent(page), `overview at 200 % in ${colorScheme} mode`).toBe(true)
  }

  const beforeCamp = await createAndInvite(page, 'Summer camp', 40, 46)
  const camp = await context.newPage()
  await camp.goto(await linkInNewMail('invitation', organizer, beforeCamp))
  await expect(camp.getByRole('heading', { level: 1, name: 'Summer camp' })).toBeVisible()
  await camp.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await untilSettled(camp)
  await camp.setViewportSize({ width: 320, height: 800 })
  await untilSettled(camp)
  await expect(camp.locator('[role="img"][data-short] [data-slot="length"]')).toHaveText('7 days')
  expect(await camp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'strip of 7 days at 320 px and 200 %').toBe(true)
  await camp.close()

  const beforeTour = await createAndInvite(page, 'Concert tour', 50, 63)
  const tour = await context.newPage()
  await tour.goto(await linkInNewMail('invitation', organizer, beforeTour))
  await tour.getByRole('radio', { name: 'Yes', exact: true }).check()
  await tour.getByRole('radio', { name: 'Neither' }).check()
  await tour.getByRole('radio', { name: 'No car' }).check()
  await tour.getByRole('button', { name: 'Save response' }).click()
  await expect(tour.getByRole('status').filter({ hasText: 'Response saved' })).toBeVisible()
  await tour.close()
  await page.reload()
  await expect(page.getByRole('img', { name: 'whole gathering' })).toBeVisible()
  const pageFits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  for (const width of [1280, 720, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await untilSettled(page)
    expect(await pageFits(), `overview of 14 days at ${width} px`).toBe(true)
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await untilSettled(page)
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await untilSettled(page)
    expect(await pageFits(), `overview of 14 days at ${width} px with 200 %`).toBe(true)
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await untilSettled(page)
    await expect.poll(async () => (await labelGaps(page)).length, { message: `labels of 14 days at ${width} px` }).toBeGreaterThanOrEqual(2)
    const gaps = await labelGaps(page)
    for (const gap of gaps) expect(gap, `gap between labels at ${width} px`).toBeGreaterThan(0)
  }
  await page.setViewportSize({ width: 1280, height: 720 })

  const overview = page.url()
  await page.goto('/members/new')
  await page.getByLabel('First name').fill('Grace')
  await page.getByLabel('Last name').fill('Hopper')
  await page.getByLabel('Mail address').fill('grace@example.org')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Members' })).toBeVisible()
  await page.evaluate(() => localStorage.setItem('adunata.locale', 'de'))
  await page.goto(overview)
  const choose = page.getByRole('link', { name: 'Weitere Mitglieder einladen' })
  const download = page.getByRole('link', { name: 'CSV herunterladen' })
  await expect(choose).toBeVisible()
  await expect(download).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await untilSettled(page)
  expect(await pageFits(), 'overview in German with an uninvited member at 390 px with 200 %').toBe(true)
  for (const control of [choose, download]) {
    expect((await control.boundingBox())!.height, 'height of an overview control').toBeGreaterThanOrEqual(44)
  }
  await choose.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mitglieder einladen' })).toBeVisible()
  await page.getByRole('button', { name: /Vorauswahl übernehmen/ }).click()
  await expect(page.getByRole('option', { name: /^Alle aktiven Mitglieder/ })).toBeVisible()
  expect(await pageFits(), 'choice of members in German at 390 px with 200 %').toBe(true)
  await page.keyboard.press('Escape')
  for (const [width, textSize] of [
    [390, '200%'],
    [320, ''],
  ] as const) {
    await page.setViewportSize({ width, height: 844 })
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size
    }, textSize)
    await untilSettled(page)
    await page.getByRole('button', { name: /Vorauswahl übernehmen/ }).click()
    const option = page.getByRole('group', { name: 'Mitwirkende eines Projekts' }).getByRole('option', { name: new RegExp(`^${projects[0]} \\(\\d+\\)$`) })
    await expect(option, `long project name in the preselection at ${width} px`).toBeVisible()
    expect(
      await option.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return box.left >= 0 && box.right <= document.documentElement.clientWidth && element.scrollWidth <= element.clientWidth
      }),
      `long project name in full inside the screen at ${width} px`,
    ).toBe(true)
    expect(await pageFits(), `open preselection with a long project name at ${width} px`).toBe(true)
    await page.keyboard.press('Escape')
  }

  await page.evaluate(() => {
    localStorage.setItem('adunata.locale', 'en')
    document.documentElement.style.fontSize = ''
  })
  await showSectionsInOverview(page, overview)
})
