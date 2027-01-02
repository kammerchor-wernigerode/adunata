/// <reference lib="dom" />
import { loadUntilGivenUp } from './catalogs.ts'
import { expect, test, type Page } from './fixtures.ts'
import { boxOf, gathering, near, open, serve } from './organizer-area.ts'
import { resize } from '../support/pageChecks.ts'

test.use({ locale: 'en-US', contextOptions: { reducedMotion: 'no-preference' } })

const appearsAt = 1000
const mayGoAt = 1500

const signOf = (page: Page) => page.locator('[data-slot=start-sign]')
const layerOf = (page: Page) => signOf(page).locator('> div')
const spinnerOf = (page: Page) => signOf(page).locator('svg')
const frameOf = (page: Page) => page.locator('header, main, footer, [data-slot=sidebar]')
const titleOf = (page: Page) => page.getByRole('heading', { level: 1 })

async function hold(page: Page, path: string): Promise<() => void> {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(path, async (route) => {
    await released
    await route.fallback()
  })
  return release
}

async function restartSignStoppedAt(page: Page, time: number): Promise<void> {
  await layerOf(page).evaluate((layer: HTMLElement, currentTime) => {
    layer.hidden = true
    layer.getBoundingClientRect()
    layer.hidden = false
    const animation = layer.getAnimations()[0]!
    animation.pause()
    animation.currentTime = currentTime
  }, time)
}

async function noteWhatFollowsSign(page: Page): Promise<void> {
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('[data-slot=start-sign]')) return
      observer.disconnect()
      document.body.dataset.atEndOfSign = document.querySelector('[data-slot=skeleton-frame]') ? 'skeleton' : 'no skeleton'
    })
    observer.observe(document.body, { childList: true })
  })
}

async function expectInTheMiddle(page: Page, box: { left: number; right: number; top: number; bottom: number }): Promise<void> {
  const window = await page.evaluate(() => ({ width: document.body.getBoundingClientRect().width, height: document.documentElement.clientHeight }))
  const room = await boxOf(layerOf(page))
  near(room.width, window.width, 'width of the layer')
  near(room.bottom, window.height, 'height of the layer')
  near((box.left + box.right) / 2, window.width / 2, 'horizontal middle')
  near((box.top + box.bottom) / 2, window.height / 2, 'vertical middle')
}

for (const width of [1280, 390]) {
  test(`spinner shows before the script has loaded and turns on when the client takes over at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await serve(page)
    const releaseScripts = await hold(page, '**/assets/*.js')
    await hold(page, '**/api/catalogs/*')
    await page.goto('/members', { waitUntil: 'commit' })
    await expect(layerOf(page)).toHaveCSS('position', 'fixed')
    await expect(layerOf(page)).toBeVisible()
    await expectInTheMiddle(page, await boxOf(spinnerOf(page)))
    const spinner = await spinnerOf(page).elementHandle()
    const turnStart = () => spinner.evaluate((element) => ({ connected: element.isConnected, startTime: element.getAnimations()[0]?.startTime }))
    const before = await turnStart()
    expect(before).toEqual({ connected: true, startTime: expect.any(Number) })
    const textsRequested = page.waitForRequest('**/api/catalogs/*')
    releaseScripts()
    await textsRequested
    expect(await turnStart()).toEqual(before)
    await expect(layerOf(page)).toBeVisible()
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`window is empty for the first second in the ${colorScheme} scheme with the motion preference ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion })
      await hold(page, '**/api/catalogs/*')
      await page.goto('/members')
      await restartSignStoppedAt(page, appearsAt - 1)
      await expect(layerOf(page)).toBeHidden()
      expect(await signOf(page).ariaSnapshot()).toBe('- status')
      await expect(frameOf(page)).toHaveCount(0)
      await restartSignStoppedAt(page, appearsAt + 1)
      await expect(layerOf(page)).toBeVisible()
      const pageColour = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
      await expect(layerOf(page)).toHaveCSS('background-color', pageColour)
    })
  }
}

test('page that is there within the first second shows at once and without the sign', async ({ page }) => {
  await serve(page)
  const release = await hold(page, '**/api/catalogs/*')
  await page.goto('/members')
  await restartSignStoppedAt(page, appearsAt - 1)
  release()
  await expect(titleOf(page)).toBeVisible()
  await expect(signOf(page)).toHaveCount(0)
})

test('page that is there right after the spinner appeared waits until it has stood for 500 milliseconds', async ({ page }) => {
  await serve(page)
  const release = await hold(page, '**/api/catalogs/*')
  await page.goto('/members')
  await restartSignStoppedAt(page, appearsAt + 100)
  release()
  await expect(titleOf(page)).toBeVisible()
  await expect(layerOf(page)).toBeVisible()
  const { delay, endTime } = await layerOf(page).evaluate((layer) => layer.getAnimations()[0]!.effect!.getComputedTiming())
  expect({ delay, endTime }).toEqual({ delay: appearsAt, endTime: mayGoAt })
  await layerOf(page).evaluate((layer) => layer.getAnimations()[0]!.play())
  await expect(signOf(page)).toHaveCount(0)
  await expect(titleOf(page)).toBeVisible()
})

for (const [when, time] of [
  ['before', mayGoAt - 100],
  ['after', mayGoAt + 100],
] as const) {
  test(`spinner whose first frame comes late, ${when} its animation would end, stands for 500 milliseconds from that frame`, async ({ page }) => {
    await hold(page, '**/api/catalogs/*')
    await Promise.all([page.waitForRequest('**/api/catalogs/*'), page.goto('/members')])
    await restartSignStoppedAt(page, time)
    await expect.poll(() => layerOf(page).evaluate((layer) => layer.getAnimations()[0]?.currentTime)).toBe(appearsAt)
    await expect(layerOf(page)).toBeVisible()
  })
}

test('spinner stays without a gap until the skeleton when texts, session and gathering are all slow', async ({ page }) => {
  await serve(page)
  const releaseTexts = await hold(page, '**/api/catalogs/*')
  const releaseSession = await hold(page, '**/api/session')
  const releaseGathering = await hold(page, '**/api/gatherings/5')
  await page.goto('/gatherings/5')
  await expect(layerOf(page)).toBeVisible()
  const sessionRequested = page.waitForRequest('**/api/session')
  releaseTexts()
  await sessionRequested
  await expect(layerOf(page)).toBeVisible()
  await expect(frameOf(page)).toHaveCount(0)
  await noteWhatFollowsSign(page)
  const gatheringRequested = page.waitForRequest('**/api/gatherings/5')
  releaseSession()
  await gatheringRequested
  await expect(page.locator('[data-slot=skeleton-frame]').first()).toBeVisible()
  await expect(signOf(page)).toHaveCount(0)
  await expect(page.locator('body')).toHaveAttribute('data-at-end-of-sign', 'skeleton')
  releaseGathering()
  await expect(page.getByRole('heading', { level: 1, name: gathering.title })).toBeVisible()
})

test('spinner stays until a page without a skeleton has its data', async ({ page }) => {
  await serve(page)
  const release = await hold(page, '**/api/members')
  await Promise.all([page.waitForRequest('**/api/members'), page.goto('/members')])
  await expect(layerOf(page)).toBeVisible()
  await expect(frameOf(page)).toHaveCount(0)
  release()
  await expect(titleOf(page)).toBeVisible()
  await expect(signOf(page)).toHaveCount(0)
})

for (const [path, request] of [
  ['/invitation', 'invitation'],
  ['/invitation', 'project'],
  ['/project', 'project'],
] as const) {
  test(`header shows without the sign on the personal link ${path} when the app starts within the first second and the ${request} is slow`, async ({ page }) => {
    await serve(page)
    const releaseTexts = await hold(page, '**/api/catalogs/*')
    const release = await hold(page, `**/api/${request}`)
    await page.goto(`${path}#${'f'.repeat(64)}`)
    await restartSignStoppedAt(page, appearsAt - 1)
    await noteWhatFollowsSign(page)
    releaseTexts()
    await expect(page.getByRole('banner')).toBeVisible()
    await expect(page.locator('body')).toHaveAttribute('data-at-end-of-sign', 'no skeleton')
    await expect(page.locator('[data-slot=skeleton-frame]').first()).toBeVisible()
    release()
    await expect(titleOf(page)).toBeVisible()
  })

  test(`spinner that has appeared stays on the personal link ${path} until the skeleton when the ${request} is slow`, async ({ page }) => {
    await serve(page)
    const releaseTexts = await hold(page, '**/api/catalogs/*')
    const release = await hold(page, `**/api/${request}`)
    await page.goto(`${path}#${'f'.repeat(64)}`)
    await expect(layerOf(page)).toBeVisible()
    await noteWhatFollowsSign(page)
    releaseTexts()
    await expect(signOf(page)).toHaveCount(0)
    await expect(page.locator('body')).toHaveAttribute('data-at-end-of-sign', 'skeleton')
    release()
    await expect(titleOf(page)).toBeVisible()
  })
}

for (const path of ['/members', '/no/such/page']) {
  test(`spinner and no frame show on ${path} while the session has no answer`, async ({ page }) => {
    await serve(page)
    await hold(page, '**/api/session')
    await Promise.all([page.waitForRequest('**/api/session'), page.goto(path)])
    await expect(layerOf(page)).toBeVisible()
    await expect(frameOf(page)).toHaveCount(0)
  })
}

test('notice in both languages takes the place of the spinner when the texts fail', async ({ page }) => {
  await page.clock.install()
  await page.route('**/api/catalogs/*', (route) => route.fulfill({ status: 503 }))
  await loadUntilGivenUp(page, 'en', async () => {
    await page.goto('/sign-in')
    await expect(layerOf(page)).toBeVisible()
  })
  for (const button of ['Neu laden', 'Reload']) await expect(page.getByRole('button', { name: button, exact: true })).toBeVisible()
  await expect(signOf(page)).toHaveCount(0)
})

for (const [what, request] of [
  ['session', '**/api/session'],
  ['gathering', '**/api/gatherings/5'],
] as const) {
  test(`error page takes the place of the spinner when the ${what} fails`, async ({ page }) => {
    await serve(page)
    await page.route(request, (route) => route.fulfill({ status: 500, body: '' }))
    const releaseTexts = await hold(page, '**/api/catalogs/*')
    await page.goto('/gatherings/5')
    await expect(layerOf(page)).toBeVisible()
    releaseTexts()
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
    await expect(signOf(page)).toHaveCount(0)
  })
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`both lines reach a screen reader with the motion preference ${reducedMotion} and the eye only under reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await hold(page, '**/api/catalogs/*')
    await page.goto('/members')
    await expect(layerOf(page)).toBeVisible()
    await expect(signOf(page)).toMatchAriaSnapshot(`
      - status:
        - /children: equal
        - paragraph: Adunata lädt …
        - paragraph: Adunata is loading …
    `)
    const lines = signOf(page).locator('p')
    expect(await lines.evaluateAll((all) => all.map((line) => line.getAttribute('lang')))).toEqual(['de', 'en'])
    const [german, english] = [await boxOf(lines.first()), await boxOf(lines.last())]
    if (reducedMotion === 'reduce') {
      await expect(spinnerOf(page)).toBeHidden()
      await expectInTheMiddle(page, { left: Math.min(german.left, english.left), right: Math.max(german.right, english.right), top: german.top, bottom: english.bottom })
      expect(german.width).toBeGreaterThan(50)
    } else {
      await expect(spinnerOf(page)).toBeVisible()
      for (const line of [german, english]) expect(line.width).toBeLessThanOrEqual(1)
    }
  })
}

for (const [path, width, textSize] of [
  ['/members', 1280, '100%'],
  ['/members', 390, '100%'],
  ['/members', 390, '200%'],
  ['/sign-in', 390, '200%'],
] as const) {
  for (const [outcome, name] of [
    ['arrives', 'Kammerchor'],
    ['fails', 'Adunata'],
  ] as const) {
    test(`nothing below the name of the ensemble moves on ${path} when it ${outcome} at ${width} px with text at ${textSize}`, async ({ page }) => {
      await serve(page)
      if (path === '/sign-in') await page.route('**/api/session', (route) => route.fulfill({ status: 401 }))
      await page.route('**/api/legal-links', (route) => (outcome === 'arrives' ? route.fulfill({ json: { ensembleName: name } }) : route.fulfill({ status: 500, body: '' })))
      const release = await hold(page, '**/api/legal-links')
      await open(page, path)
      await resize(page, width, textSize)
      const line = page.locator('header span.font-heading, [data-slot=sidebar-header] span')
      const below = page.locator(width === 1280 ? '[data-slot=sidebar-content]' : 'main')
      await expect(line).toHaveText('')
      const before = await boxOf(below)
      release()
      await expect(line).toHaveText(name)
      near((await boxOf(below)).top, before.top, 'top edge')
    })
  }
}
