/// <reference lib="dom" />
import { AxeBuilder } from '@axe-core/playwright'
import { pageColour, tokenColour } from '../support/fill.ts'
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { boxOf, gathering, members, near, open, reportSafeArea, roomOfScrollBar, serve } from './organizer-area.ts'
import { untilPressOutsideCloses } from '../support/settled.ts'

test.use({ locale: 'en-US' })

const sidebarOf = (page: Page) => page.locator('[data-slot=sidebar]')
const menuButtonOf = (page: Page) => page.getByRole('button', { name: 'Menu' })
const dialogOf = (page: Page) => page.getByRole('dialog', { name: 'Menu' })
const scrollerOf = (dialog: Locator) => dialog.locator('[data-slot=sheet-scroller]')
const accountOf = (place: Locator | Page) => place.getByRole('button', { name: 'Account of Ada Lovelace' })
const headingOf = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const skipLinkOf = (page: Page, name = 'Skip to main content') => page.getByRole('link', { name, exact: true })
const failure = 'The server did not answer. Try again in a moment.'

async function enlargeText(page: Page, size = '200%'): Promise<void> {
  await page.evaluate((fontSize) => {
    document.documentElement.style.fontSize = fontSize
  }, size)
}

async function scrollsOnlyVertically(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
}

async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).analyze()
  return results.violations.map((violation) => `${violation.id} at ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
}

async function openMenu(page: Page): Promise<Locator> {
  await menuButtonOf(page).click()
  await expect(dialogOf(page).getByRole('button', { name: 'Close' })).toBeFocused()
  return dialogOf(page)
}

async function failSignOut(page: Page): Promise<void> {
  await page.route('**/api/session', (route) => (route.request().method() === 'DELETE' ? route.fulfill({ status: 500 }) : route.fallback()))
}

async function hold(page: Page, url: string, method = 'GET'): Promise<(status?: number) => void> {
  let release: (status?: number) => void = () => {}
  const released = new Promise<number | undefined>((resolve) => (release = resolve))
  await page.route(url, async (route) => {
    if (route.request().method() !== method) return route.fallback()
    const status = await released
    return status === undefined ? route.fallback() : route.fulfill({ status })
  })
  return release
}

async function outdateSession(page: Page): Promise<void> {
  await page.clock.setFixedTime(Date.now() + 120_000)
}

async function animationsOf(page: Page): Promise<(rate: number) => Promise<void>> {
  const session = await page.context().newCDPSession(page)
  await session.send('Animation.enable')
  return async (playbackRate) => {
    await session.send('Animation.setPlaybackRate', { playbackRate })
  }
}

async function haltedHalfway(page: Page) {
  return page.evaluate(() => {
    const overlay = document.querySelector("[data-slot$='overlay']")!
    const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
    const redOf = (colour: string) => {
      context.fillStyle = colour
      context.fillRect(0, 0, 1, 1)
      return context.getImageData(0, 0, 1, 1).data[0]!
    }
    const probe = document.createElement('div')
    document.body.append(probe)
    const [clear, dimmed] = ['var(--background)', 'color-mix(in srgb, var(--background) 50%, black)'].map((colour) => {
      probe.style.backgroundColor = colour
      return redOf(getComputedStyle(probe).backgroundColor)
    })
    probe.remove()
    return [document.documentElement, document.body].map((element) => {
      const [change, backdrop] = [element, overlay].map((target) => target.getAnimations()[0]!)
      const duration = Number(change!.effect!.getTiming().duration)
      for (const animation of [change!, backdrop!]) {
        animation.pause()
        animation.currentTime = duration / 2
      }
      const share = (clear! - redOf(getComputedStyle(element).backgroundColor)) / (clear! - dimmed!)
      return { duration, backdropDuration: Number(backdrop!.effect!.getTiming().duration), distance: Math.abs(share - Number(getComputedStyle(overlay).opacity)) }
    })
  })
}

async function surfaceOf(dialog: Locator) {
  return dialog.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const { left, top, width, height } = getComputedStyle(element, '::before')
    const start = { left: box.left + parseFloat(left), top: box.top + parseFloat(top) }
    return { ...start, right: start.left + parseFloat(width), bottom: start.top + parseFloat(height) }
  })
}

async function edgeOf(dialog: Locator) {
  return dialog.evaluate((element) =>
    [undefined, '::before'].map((pseudo) => {
      const { borderRightWidth, borderRightColor } = getComputedStyle(element, pseudo)
      return { width: borderRightWidth, colour: borderRightColor }
    }),
  )
}

async function finishAnimations(page: Page): Promise<void> {
  await page.evaluate(() => document.getAnimations().forEach((animation) => animation.finish()))
}

async function pointerAt(page: Page, pointer: 'mouse' | 'finger', x: number, y: number): Promise<{ press: () => Promise<unknown>; release: () => Promise<unknown> }> {
  if (pointer === 'mouse') {
    await page.mouse.move(x, y)
    return { press: () => page.mouse.down(), release: () => page.mouse.up() }
  }
  const session = await page.context().newCDPSession(page)
  return {
    press: () => session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }),
    release: () => session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
  }
}

async function recordFocus(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const focused: string[] = []
    Object.assign(window, { focused })
    document.addEventListener('focusin', (event) => focused.push((event.target as HTMLElement).textContent))
  })
  return () => page.evaluate(() => (window as unknown as { focused: string[] }).focused)
}

test('sidebar and frame stand in the middle of the window at the same place on every page', async ({ page }) => {
  await serve(page)
  await open(page, '/members')
  const scrollBar = await roomOfScrollBar(page)
  for (const [width, sidebarLeft, headingLeft] of [
    [1280, 0, 272],
    [1440, 80, 352],
    [1920, 320, 592],
    [2560, 640, 912],
  ] as const) {
    await page.setViewportSize({ width: width + scrollBar, height: 800 })
    for (const path of ['/members', '/members/100', '/projects/7']) {
      await open(page, path)
      const sidebar = await boxOf(sidebarOf(page))
      near(sidebar.left, sidebarLeft, `sidebar of ${path} at ${width} px`)
      near(sidebar.width, 256, `width of the sidebar of ${path} at ${width} px`)
      near((await boxOf(page.getByRole('heading', { level: 1 }))).left, headingLeft, `heading of ${path} at ${width} px`)
    }
    await expect(sidebarOf(page)).toHaveCSS('border-right-width', '1px')
    await expect(sidebarOf(page)).toHaveCSS('border-left-width', width > 1280 ? '1px' : '0px')
    await expect(sidebarOf(page)).toHaveCSS('box-shadow', 'none')
  }
})

test('width of the window in rem decides between sidebar and menu', async ({ page }) => {
  await serve(page)
  await open(page, '/members')
  const scrollBar = await roomOfScrollBar(page)
  await page.setViewportSize({ width: 992 + scrollBar, height: 800 })
  await expect(sidebarOf(page)).toBeVisible()
  await expect(menuButtonOf(page)).toHaveCount(0)
  await page.setViewportSize({ width: 991 + scrollBar, height: 800 })
  await expect(menuButtonOf(page)).toBeVisible()
  await expect(sidebarOf(page)).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(sidebarOf(page)).toBeVisible()
  await enlargeText(page)
  await expect(menuButtonOf(page)).toBeVisible()
  expect(await scrollsOnlyVertically(page)).toBe(true)
  await page.setViewportSize({ width: 2560, height: 800 })
  await expect(sidebarOf(page)).toBeVisible()
})

test('sidebar stays in view on a long page and ignores the shortcut of the browser', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 600 })
  await open(page, '/members')
  const before = await boxOf(sidebarOf(page))
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  expect(await boxOf(sidebarOf(page))).toEqual(before)
  await expect(sidebarOf(page).getByText('Adunata')).toBeInViewport({ ratio: 1 })
  await expect(sidebarOf(page).getByRole('link', { name: 'Gatherings' })).toBeInViewport({ ratio: 1 })
  await expect(accountOf(page)).toBeInViewport({ ratio: 1 })
  for (const shortcut of ['Control+b', 'Meta+b']) await page.keyboard.press(shortcut)
  expect(await boxOf(sidebarOf(page))).toEqual(before)
})

test('sidebar stays in view in a browser that holds fixed elements inside a query container', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 600 })
  await open(page, '/members')
  const contained = await page.evaluate(() => {
    const containers = [...document.querySelectorAll<HTMLElement>('body *')].filter((element) => getComputedStyle(element).containerType !== 'normal')
    for (const container of containers) container.style.contain = 'layout'
    return containers.length
  })
  expect(contained).toBeGreaterThan(0)
  const before = await boxOf(sidebarOf(page))
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  expect(await boxOf(sidebarOf(page))).toEqual(before)
})

test('every entry of the sidebar comes into view with the focus in a low window', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 250 })
  await open(page, '/members')
  await page.keyboard.press('Tab')
  for (const entry of [...['Gatherings', 'Members', 'Settings'].map((name) => sidebarOf(page).getByRole('link', { name })), accountOf(page)]) {
    await page.keyboard.press('Tab')
    await expect(entry).toBeFocused()
    await expect(entry).toBeInViewport({ ratio: 1 })
  }
  const [last, account] = [await boxOf(sidebarOf(page).getByRole('link', { name: 'Settings' })), await boxOf(accountOf(page))]
  expect(account.top - last.bottom, 'account menu right after the last destination').toBeLessThan(40)
})

test('Tab reaches skip link, navigation, account menu and content in this order in both forms', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await open(page, '/members')
  const inMain = () => page.evaluate(() => document.activeElement!.closest('main') !== null)
  for (const entry of [skipLinkOf(page), ...['Gatherings', 'Members', 'Settings'].map((name) => page.getByRole('link', { name, exact: true })), accountOf(page)]) {
    await page.keyboard.press('Tab')
    await expect(entry).toBeFocused()
  }
  await page.keyboard.press('Tab')
  expect(await inMain()).toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  await page.keyboard.press('Tab')
  await expect(skipLinkOf(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(menuButtonOf(page)).toBeFocused()
  await page.keyboard.press('Tab')
  expect(await inMain()).toBe(true)
})

for (const [path, width] of [
  ['/members', 1280],
  ['/members', 390],
  ['/gatherings/5/edit', 1280],
  ['/gatherings/5/edit', 390],
] as const) {
  test(`skip link leads past the navigation and leaves address and history alone on ${path} at ${width} px`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width, height: 844 })
    await open(page, path)
    const main = page.getByRole('main')
    await expect(skipLinkOf(page)).toHaveCount(1)
    expect(await skipLinkOf(page).evaluate((link) => link.closest('header, nav, [data-slot=sidebar]')), 'landmark around the link').toBeNull()
    await expect(skipLinkOf(page)).toHaveAttribute('href', `#${await main.getAttribute('id')}`)
    const history = () => page.evaluate(() => ({ href: window.location.href, length: window.history.length, state: window.history.state as unknown }))
    const before = await history()
    await page.keyboard.press('Tab')
    await expect(skipLinkOf(page)).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(main).toBeFocused()
    expect(await history()).toEqual(before)
    for (const forcedColors of ['active', 'none'] as const) {
      await page.emulateMedia({ forcedColors })
      await expect(main).toHaveCSS('outline-style', 'none')
    }
    await page.keyboard.press('Tab')
    await expect(main.locator(':focus')).toHaveCount(1)
    await expect(main).not.toHaveAttribute('tabindex')
  })
}

test('press on the skip link brings the start of the main area into view on a scrolled page', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 400 })
  await open(page, '/members')
  const main = page.getByRole('main')
  await skipLinkOf(page).focus()
  await page.evaluate(() => window.scrollTo(0, 300))
  expect((await boxOf(main)).top).toBeLessThan(-100)
  await page.keyboard.press('Enter')
  await expect(main).toBeFocused()
  near((await boxOf(main)).top, 0, 'top of the main area')
})

test('main area keeps the focus from the skip link when the window loses it', async ({ page }) => {
  await serve(page)
  await open(page, '/members')
  const main = page.getByRole('main')
  await skipLinkOf(page).focus()
  await page.keyboard.press('Enter')
  await main.dispatchEvent('blur')
  await expect(main).toHaveAttribute('tabindex', '-1')
  await expect(main).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(main).not.toHaveAttribute('tabindex')
})

test('press on the skip link with a modifier key stays with the browser', async ({ page }) => {
  await serve(page)
  await open(page, '/members')
  for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey']) {
    const takenOver = await skipLinkOf(page).evaluate((link, key) => {
      let prevented = false
      const record = (event: Event) => {
        prevented = event.defaultPrevented
        event.preventDefault()
      }
      window.addEventListener('click', record, { once: true })
      link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, [key]: true }))
      return prevented
    }, modifier)
    expect(takenOver, modifier).toBe(false)
  }
})

test('notice about a deleted member still stands after a press on the skip link', async ({ page }) => {
  await serve(page)
  await open(page, '/members/100')
  await page.getByRole('button', { name: 'Delete member' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: /^Delete/ }).click()
  const notice = page.locator('main [data-slot=alert]', { hasText: 'was deleted' })
  await expect(notice).toBeFocused()
  await skipLinkOf(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(notice).toBeVisible()
})

test('skip link stands at the start of the block above the page and shifts nothing', async ({ page }) => {
  await serve(page)
  await open(page, '/members')
  const scrollBar = await roomOfScrollBar(page)
  const link = skipLinkOf(page)
  for (const [width, left] of [
    [390, 16],
    [1280, 16],
    [1440, 96],
    [1920, 336],
    [2560, 656],
  ] as const) {
    await page.setViewportSize({ width: width + scrollBar, height: 800 })
    await open(page, '/members')
    const placeOfPage = async () => [await boxOf(page.getByRole('banner')), await boxOf(page.getByRole('main'))]
    const before = await placeOfPage()
    expect((await boxOf(link)).width, `hidden link at ${width} px`).toBe(1)
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
    const box = await boxOf(link)
    near(box.left, left, `left edge at ${width} px`)
    near(box.top, 16, `top edge at ${width} px`)
    expect(box.bottom - box.top).toBeGreaterThanOrEqual(44)
    const topmost = await link.evaluate((element, [x, y]) => document.elementFromPoint(x, y) === element, [(box.left + box.right) / 2, (box.top + box.bottom) / 2] as const)
    expect(topmost, `topmost at ${width} px`).toBe(true)
    expect(await placeOfPage(), `banner and main area at ${width} px`).toEqual(before)
  }
  await page.keyboard.press('Tab')
  await page.evaluate(() => window.scrollTo(0, 300))
  await link.focus()
  near((await boxOf(link)).top, 16, 'top edge on a scrolled page')
  expect(await page.evaluate(() => window.scrollY), 'place of the scrolled page').toBe(300)
})

test('sidebar and skip link keep clear of the safe area', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1180, height: 820 })
  await open(page, '/members')
  await reportSafeArea(page, { side: 59, bottom: 20 })
  near((await boxOf(sidebarOf(page))).left, 59, 'left edge of the sidebar')
  expect((await boxOf(accountOf(page))).bottom, 'lower edge of the account menu').toBeLessThanOrEqual(820 - 20)
  await page.keyboard.press('Tab')
  await expect(skipLinkOf(page)).toBeFocused()
  near((await boxOf(skipLinkOf(page))).left, 75, 'left edge of the skip link')
  await enlargeText(page, '400%')
  await expect(skipLinkOf(page)).toBeFocused()
  expect((await boxOf(skipLinkOf(page))).right, 'right edge of the skip link').toBeLessThanOrEqual(1180 - 59)
})

for (const [locale, name] of [
  ['en-US', 'Skip to main content'],
  ['de-DE', 'Zum Hauptinhalt springen'],
] as const) {
  test.describe(`with ${locale}`, () => {
    test.use({ locale })
    test('skip link and its outline lie inside a small phone with enlarged text', async ({ page }) => {
      await serve(page)
      await page.setViewportSize({ width: 320, height: 640 })
      await open(page, '/members')
      await enlargeText(page)
      const link = skipLinkOf(page, name)
      await page.keyboard.press('Tab')
      await expect(link).toBeFocused()
      for (const forcedColors of ['none', 'active'] as const) {
        await page.emulateMedia({ forcedColors })
        await expect(link).toHaveCSS('outline-width', '2px')
        await expect(link).toHaveCSS('outline-offset', '2px')
        const box = await boxOf(link)
        const windowWidth = await page.evaluate(() => document.documentElement.clientWidth)
        expect(Math.min(box.left, box.top) - 4, 'outline at the start').toBeGreaterThanOrEqual(0)
        expect(box.right + 4, 'outline at the right edge').toBeLessThanOrEqual(windowWidth)
        expect(box.bottom + 4, 'outline at the lower edge').toBeLessThanOrEqual(640)
        expect(await link.evaluate((element) => element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight), 'text not cut').toBe(true)
      }
    })
  })
}

test('skip link is out of reach while the menu is open', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  const dialog = await openMenu(page)
  await expect(skipLinkOf(page)).toHaveCount(0)
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let press = 0; press < 7; press++) {
      await page.keyboard.press(key)
      expect(await dialog.evaluate((element) => element.contains(document.activeElement)), `${key} ${press + 1}`).toBe(true)
    }
  }
})

test('Tab reaches the links of the breadcrumbs between account menu or "Menu" and the content', async ({ page }) => {
  await serve(page)
  const step = (name: string) => page.getByRole('navigation', { name: 'Parent pages' }).getByRole('link', { name })
  const inMain = () => page.evaluate(() => document.activeElement!.closest('main') !== null)
  for (const { width, entry, steps } of [
    { width: 1280, entry: accountOf(page), steps: ['Gatherings', 'Rehearsal weekend'] },
    { width: 390, entry: menuButtonOf(page), steps: ['Rehearsal weekend'] },
  ]) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/gatherings/5/edit')
    await entry.focus()
    for (const name of steps) {
      await page.keyboard.press('Tab')
      await expect(step(name)).toBeFocused()
    }
    await page.keyboard.press('Tab')
    expect(await inMain(), `content at ${width} px`).toBe(true)
  }
})

test('current destination stands out in both colour schemes and under forced colours', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await open(page, '/members')
  const [current, other] = ['Members', 'Settings'].map((name) => sidebarOf(page).getByRole('link', { name })) as [Locator, Locator]
  const lookOf = (link: Locator) =>
    link.evaluate((element) => {
      const [style, bar] = [getComputedStyle(element), getComputedStyle(element, '::before')]
      return {
        height: element.getBoundingClientRect().height,
        surface: style.backgroundColor,
        weight: style.fontWeight,
        line: style.textDecorationLine,
        underline: style.textDecorationColor,
        thickness: style.textDecorationThickness,
        bar: bar.content === 'none' ? undefined : [bar.borderLeftWidth, bar.borderLeftColor, bar.height],
      }
    })
  const token = (name: string) =>
    page.evaluate((property) => {
      const probe = document.createElement('div')
      probe.style.color = `var(${property})`
      document.body.append(probe)
      const colour = getComputedStyle(probe).color
      probe.remove()
      return colour
    }, name)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await page.mouse.move(900, 700)
    const [primary, selected, input, foreground] = [await token('--primary'), await token('--selected'), await token('--input'), await token('--foreground')]
    const [marked, plain] = [await lookOf(current), await lookOf(other)]
    expect(marked, colorScheme).toMatchObject({ surface: selected, weight: '600', line: 'underline', underline: primary, thickness: '2px', bar: ['3px', primary, `${marked.height}px`] })
    expect(plain, colorScheme).toMatchObject({ surface: 'rgba(0, 0, 0, 0)', weight: '500', line: 'underline', underline: input, thickness: '1px', bar: undefined })
    expect(plain.height).toBeGreaterThanOrEqual(44)
    await other.hover()
    await expect(other).toHaveCSS('text-decoration-color', foreground)
    await expect(other).toHaveCSS('background-color', plain.surface)
  }
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'active' })
  expect(await lookOf(current)).toMatchObject({ weight: '600', thickness: '2px', bar: ['3px', expect.any(String), expect.any(String)] })
  await page.emulateMedia({ forcedColors: 'none' })
  await skipLinkOf(page).focus()
  await page.keyboard.press('Tab')
  const outlineInset = (link: Locator) => link.evaluate((element) => -parseFloat(getComputedStyle(element).outlineOffset) - parseFloat(getComputedStyle(element).outlineWidth))
  await expect(page.locator(':focus')).toHaveCSS('outline-width', '2px')
  expect(await outlineInset(page.locator(':focus')), 'outline inside a destination').toBeGreaterThanOrEqual(0)
  await page.keyboard.press('Tab')
  await expect(current).toBeFocused()
  expect(await outlineInset(current), 'bar of 3 px and gap of 2 px before the outline').toBe(5)
})

test('long names wrap in header, sidebar and menu and the page scrolls only vertically', async ({ page }) => {
  await serve(page)
  const ensemble = 'Project Ensemble for Early and New Music in Lindenhall'
  await page.route('**/api/legal-links', (route) => route.fulfill({ json: { ensembleName: ensemble } }))
  await page.route('**/api/session', (route) => route.fulfill({ json: { ...members[0], firstName: 'Anna-Katharina', lastName: 'Schulze-Bergmann' } }))
  const trigger = page.getByRole('button', { name: 'Account of Anna-Katharina Schulze-Bergmann' })
  const uncut = (element: Locator) => element.evaluate((target) => target.scrollWidth <= target.clientWidth || getComputedStyle(target).display === 'inline')
  for (const [width, text] of [
    [1280, '100%'],
    [390, '100%'],
    [390, '200%'],
  ] as const) {
    const at = `${width} px with text at ${text}`
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/members')
    await enlargeText(page, text)
    const name = page.getByRole('banner').getByText(ensemble)
    await expect(name, at).toBeVisible()
    expect(await uncut(name), at).toBe(true)
    expect(await scrollsOnlyVertically(page), at).toBe(true)
    if (width === 390) {
      const [button, box] = [await boxOf(menuButtonOf(page)), await boxOf(name)]
      if (text === '100%') expect(box.left, 'name beside the button').toBeGreaterThanOrEqual(button.right)
      const dialog = await openMenu(page)
      expect(await scrollerOf(dialog).evaluate((element) => element.scrollWidth <= element.clientWidth), `dialog at ${at}`).toBe(true)
    }
    await expect(trigger, at).toHaveText('Anna-Katharina Schulze-Bergmann')
    expect(await trigger.evaluate((element) => element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight), at).toBe(true)
  }
})

test('header of a phone scrolls away with the page', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 600 })
  await open(page, '/members')
  await expect(menuButtonOf(page)).toBeInViewport()
  await expect(page.getByRole('banner').getByText('Adunata')).toBeInViewport()
  await expect(page.getByRole('banner').getByRole('link')).toHaveCount(0)
  await page.evaluate(() => window.scrollBy(0, window.innerHeight))
  await expect(menuButtonOf(page)).not.toBeInViewport()
})

test('menu stands at the left edge above a dimmed page in both colour schemes', async ({ page }) => {
  await serve(page)
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/projects/7')
    const dialog = await openMenu(page)
    const body = await boxOf(page.locator('body'))
    const right = width === 390 ? body.right : 288
    expect(await boxOf(dialog)).toEqual({ left: 0, top: 0, width: right, right, bottom: 844 })
    expect(await surfaceOf(dialog)).toEqual({ left: 0, top: -128, right, bottom: 844 + 128 })
    expect(await boxOf(page.locator('[data-slot=sheet-overlay]')), 'backdrop').toEqual(body)
    for (const end of [dialog.getByRole('button', { name: 'Close' }), accountOf(dialog)]) await expect(end).toBeInViewport({ ratio: 1 })
    await expect(dialog.getByRole('link')).toHaveText(['Gatherings', 'Members', 'Settings'])
    await expect(dialog.locator('[aria-current=page]')).toHaveText('Gatherings')
    await expect(accountOf(dialog)).toBeVisible()
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await expect(page.locator('[data-slot=sheet-overlay]')).toHaveCSS('background-color', /^(rgba\(0, 0, 0, 0\.5\)|oklab\(0 0 0 \/ 0\.5\))$/)
      const [edge, input] = await dialog.evaluate((element) => {
        const probe = document.createElement('div')
        probe.style.color = 'var(--input)'
        element.append(probe)
        const colours = [getComputedStyle(element).borderRightColor, getComputedStyle(probe).color]
        probe.remove()
        return colours
      })
      if (width === 768) {
        expect(edge).toBe(input)
        expect(await edgeOf(dialog), `edge in ${colorScheme}`).toEqual([
          { width: '1px', colour: input },
          { width: '1px', colour: input },
        ])
      }
      if (width === 390) {
        const surface = await tokenColour(page, '--card')
        for (const name of ['html', 'body']) await expect(page.locator(name), `${name} in ${colorScheme}`).toHaveCSS('background-color', surface)
      }
    }
    await expect(dialog).toHaveCSS('border-width', width === 390 ? '0px' : '0px 1px 0px 0px')
    expect((await edgeOf(dialog)).map((edge) => edge.width)).toEqual(width === 390 ? ['0px', '0px'] : ['1px', '1px'])
    expect(await page.evaluate(() => document.getAnimations().length), 'animations with reduced motion').toBe(0)
    await page.keyboard.press('Escape')
    await expect(dialogOf(page)).toHaveCount(0)
    expect(await page.evaluate(() => document.getAnimations().length), 'animations after closing').toBe(0)
    for (const name of ['html', 'body']) await expect(page.locator(name)).toHaveCSS('background-color', await tokenColour(page, '--background'))
  }
})

test('menu is as wide as the window only in an upright window narrower than 30rem or in one narrower than 19rem', async ({ page }) => {
  await serve(page)
  for (const [width, height, full] of [
    [479, 844, true],
    [480, 844, false],
    [470, 400, false],
    [300, 250, true],
    [844, 390, false],
  ] as const) {
    await page.setViewportSize({ width, height })
    await open(page, '/members')
    const dialog = await openMenu(page)
    expect((await boxOf(dialog)).width, `${width} by ${height} px`).toBe(full ? (await boxOf(page.locator('body'))).width : 288)
  }
})

for (const [name, enlarge] of [
  ['enlarged text', (page: Page) => enlargeText(page)],
  ['the safe area', (page: Page) => reportSafeArea(page, { side: 59 })],
] as const) {
  test(`menu that fills a low window because of ${name} has no edge and its colour around the page`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width: 320, height: 256 })
    await open(page, '/members')
    const dialog = await openMenu(page)
    const widths = async () => (await edgeOf(dialog)).map((edge) => edge.width)
    expect(await widths(), 'edge beside the page').toEqual(['1px', '1px'])
    await enlarge(page)
    await expect.poll(widths, 'edge at full width').toEqual(['0px', '0px'])
    expect((await boxOf(dialog)).width).toBe((await boxOf(page.locator('body'))).width)
    for (const element of ['html', 'body']) await expect(page.locator(element)).toHaveCSS('background-color', await tokenColour(page, '--card'))
    await page.setViewportSize({ width: 768, height: 844 })
    await expect.poll(widths, 'edge in a wider window').toEqual(['1px', '1px'])
  })
}

for (const [form, width] of [
  ['sidebar', 1180],
  ['menu', 844],
] as const) {
  test(`entry of the ${form} that gets the focus stands above the safe area`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width, height: 390 })
    await open(page, '/members')
    await reportSafeArea(page, { bottom: 21 })
    const place = form === 'menu' ? await openMenu(page) : sidebarOf(page)
    const entry = place.getByRole('link', { name: 'Settings' })
    const height = Math.ceil((await boxOf(entry)).bottom) + 5
    await page.setViewportSize({ width, height })
    await place.getByRole('link', { name: 'Members' }).focus()
    await page.keyboard.press('Tab')
    await expect(entry).toBeFocused()
    await expect.poll(async () => (await boxOf(entry)).bottom).toBeLessThanOrEqual(height - 21)
  })
}

test('menu of a phone held sideways fills the screen and keeps its entries clear of the safe area', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 844, height: 390 })
  await open(page, '/members')
  await reportSafeArea(page, { side: 59, bottom: 21 })
  const button = await boxOf(menuButtonOf(page))
  const dialog = await openMenu(page)
  const [surface, body, close] = [await boxOf(dialog), await boxOf(page.locator('body')), await boxOf(dialog.getByRole('button', { name: 'Close' }))]
  expect([surface.left, surface.right]).toEqual([0, 288 + 59])
  expect(await boxOf(page.locator('[data-slot=sheet-overlay]'))).toEqual(body)
  near(close.left, button.left, 'left edge of "Close"')
  near(close.top, button.top, 'upper edge of "Close"')
  const starts = await scrollerOf(dialog).evaluate((scroller) => {
    const lined = [...scroller.querySelectorAll(':not(button)')].filter((element) => parseFloat(getComputedStyle(element).borderTopWidth) + parseFloat(getComputedStyle(element).borderBottomWidth) > 0)
    return [...lined, ...scroller.querySelectorAll('nav a')].map((element) => element.getBoundingClientRect().left)
  })
  expect(starts.length).toBeGreaterThan(3)
  expect(new Set(starts), 'start of entries and lines').toEqual(new Set([59]))
  await scrollerOf(dialog).evaluate((element) => element.scrollTo(0, element.scrollHeight))
  await expect.poll(async () => (await boxOf(accountOf(dialog))).bottom).toBeLessThanOrEqual(390 - 21)
})

test('"Close" stands where "Menu" stood on a phone', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  const button = await boxOf(menuButtonOf(page))
  const close = await boxOf((await openMenu(page)).getByRole('button', { name: 'Close' }))
  near(close.left, button.left, 'left edge')
  near(close.top, button.top, 'upper edge')
})

for (const path of ['/members', '/settings/sections/1']) {
  test(`menu keeps the scroll position of ${path}`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, path)
    const place = () => page.evaluate(() => window.scrollY)
    const end = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    expect(end).toBeGreaterThan(20)
    for (const scrolled of [20, end]) {
      await page.evaluate((top) => window.scrollTo(0, top), scrolled)
      await expect.poll(place).toBe(scrolled)
      await menuButtonOf(page).dispatchEvent('click')
      const close = dialogOf(page).getByRole('button', { name: 'Close' })
      await expect(close).toBeFocused()
      await expect(close).toBeInViewport({ ratio: 1 })
      for (let press = 0; press < 5; press++) await page.keyboard.press('Tab')
      expect(await place(), `open at ${scrolled} px`).toBe(scrolled)
      await page.keyboard.press('Escape')
      await expect(dialogOf(page)).toHaveCount(0)
      await expect(menuButtonOf(page)).toBeFocused()
      expect(await place(), `closed at ${scrolled} px`).toBe(scrolled)
    }
  })
}

test('menu stays in the window when a phone turns on a scrolled page', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  await page.evaluate(() => window.scrollTo(0, 600))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(600)
  await menuButtonOf(page).dispatchEvent('click')
  const dialog = dialogOf(page)
  const close = dialog.getByRole('button', { name: 'Close' })
  await expect(close).toBeFocused()
  for (const [width, height] of [
    [844, 390],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    const expected = { top: 12, width: width === 844 ? 288 : (await boxOf(page.locator('body'))).width }
    await expect.poll(async () => ({ top: (await boxOf(close)).top, width: (await boxOf(dialog)).width })).toEqual(expected)
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  }
})

for (const [name, path, button, opening, closing] of [
  ['menu', '/members', 'Menu', 240, 180],
  ['question', '/members/100', 'Delete member', 100, 100],
] as const) {
  test(`colour around the page keeps step with the backdrop of the ${name}`, async ({ page }) => {
    await serve(page)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 768, height: 844 })
    await open(page, path)
    const setPlaybackRate = await animationsOf(page)
    await setPlaybackRate(0)
    const overlay = page.locator("[data-slot$='overlay']")
    for (const [act, expected] of [
      [() => page.getByRole('button', { name: button }).click(), opening],
      [() => page.keyboard.press('Escape'), closing],
    ] as const) {
      await act()
      await expect.poll(() => page.evaluate(() => document.documentElement.getAnimations().length)).toBe(1)
      await expect(overlay).toHaveCount(1)
      for (const { duration, backdropDuration, distance } of await haltedHalfway(page)) {
        expect([duration, backdropDuration]).toEqual([expected, expected])
        expect(distance, 'distance to the opacity of the backdrop').toBeLessThanOrEqual(0.05)
      }
      await finishAnimations(page)
    }
    await expect(overlay).toHaveCount(0)
  })
}

test('menu slides through the property translate and sets no transform', async ({ page }) => {
  await serve(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  const setPlaybackRate = await animationsOf(page)
  await setPlaybackRate(0)
  const slide = () =>
    dialogOf(page).evaluate((element) =>
      element.getAnimations().map(({ effect }) => {
        const keyframes = (effect as KeyframeEffect).getKeyframes()
        return { duration: effect!.getTiming().duration, translate: keyframes.map((keyframe) => keyframe.translate), transforms: keyframes.some((keyframe) => 'transform' in keyframe) }
      }),
    )
  await menuButtonOf(page).click()
  await expect.poll(slide).toEqual([{ duration: 240, translate: ['-100%', 'none'], transforms: false }])
  await finishAnimations(page)
  await page.keyboard.press('Escape')
  await expect.poll(slide).toEqual([{ duration: 180, translate: ['none', '-100%'], transforms: false }])
  await finishAnimations(page)
  await expect(dialogOf(page)).toHaveCount(0)
})

test('page loads in its colour without a transition', async ({ page }) => {
  await serve(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const faded: string[] = []
    Object.assign(window, { faded })
    document.addEventListener('transitionrun', (event) => faded.push((event.target as Element).tagName))
  })
  await open(page, '/members')
  const faded = await page.evaluate(() => (window as unknown as { faded: string[] }).faded)
  expect(faded.filter((name) => ['HTML', 'BODY'].includes(name))).toEqual([])
  expect(await pageColour(page)).toBe(await tokenColour(page, '--background'))
})

test('menu is no wider than a small phone and every entry can be reached with enlarged text', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 320, height: 400 })
  await open(page, '/members')
  await enlargeText(page)
  const dialog = await openMenu(page)
  expect((await boxOf(dialog)).width).toBeLessThanOrEqual(320)
  expect(await scrollerOf(dialog).evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  for (const entry of [...['Gatherings', 'Members', 'Settings'].map((name) => dialog.getByRole('link', { name })), accountOf(dialog)]) {
    await page.keyboard.press('Tab')
    await expect(entry).toBeFocused()
    await expect(entry).toBeInViewport({ ratio: 1 })
  }
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused()
})

test('"Close", Escape and a press beside the menu close it and give the focus back', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 768, height: 844 })
  await open(page, '/members')
  for (const [way, close] of Object.entries({
    '"Close"': () => page.getByRole('button', { name: 'Close' }).click(),
    Escape: () => page.keyboard.press('Escape'),
    'a press beside it': async () => {
      await untilPressOutsideCloses(page)
      await page.mouse.click(370, 400)
    },
  })) {
    await openMenu(page)
    await close()
    await expect(dialogOf(page), way).toHaveCount(0)
    await expect(menuButtonOf(page), way).toBeFocused()
  }
  const dialog = await openMenu(page)
  await accountOf(dialog).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialogOf(page)).toHaveCount(0)
})

test('page stays locked and out of reach until the menu has slid out', async ({ page }) => {
  await serve(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  const setPlaybackRate = await animationsOf(page)
  const dialog = await openMenu(page)
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
  await setPlaybackRate(0)
  await page.keyboard.press('Enter')
  await expect.poll(() => dialog.evaluate((element) => element.getAnimations().length)).toBe(1)
  for (let press = 0; press < 6; press++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  }
  await dialog.getByRole('link', { name: 'Gatherings' }).focus()
  await page.keyboard.press('Enter')
  const destination = await boxOf(dialog.getByRole('link', { name: 'Gatherings' }))
  await page.mouse.click(destination.left + 20, destination.top + 20)
  await expect(page).toHaveURL(/\/members$/)
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden')
  await setPlaybackRate(1)
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
  await expect(menuButtonOf(page)).toBeFocused()
})

for (const answer of ['before', 'after'] as const) {
  test(`main heading gets the focus when the next page answers ${answer} the menu is gone`, async ({ page }) => {
    await serve(page)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, '/gatherings')
    const setPlaybackRate = await animationsOf(page)
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/api/members', async (route) => {
      await released
      await route.fulfill({ json: members })
    })
    const dialog = await openMenu(page)
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
    const focused = await recordFocus(page)
    if (answer === 'before') {
      release()
      await setPlaybackRate(0)
      await dialog.getByRole('link', { name: 'Members' }).click()
      await expect(page.locator('main h1')).toHaveText('Members')
      await expect(dialog).toBeVisible()
      await setPlaybackRate(1)
    } else {
      await dialog.getByRole('link', { name: 'Members' }).click()
      await expect(dialogOf(page)).toHaveCount(0)
      await expect(headingOf(page, 'Gatherings')).toBeVisible()
      release()
    }
    await expect(headingOf(page, 'Members')).toBeFocused()
    await expect(dialogOf(page)).toHaveCount(0)
    expect(await focused()).not.toContain('Menu')
  })
}

test('menu opened again while the chosen page loads closes when that page arrives', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/gatherings')
  const release = await hold(page, '**/api/members')
  await (await openMenu(page)).getByRole('link', { name: 'Members' }).click()
  await expect(dialogOf(page)).toHaveCount(0)
  await openMenu(page)
  await expect(headingOf(page, 'Members')).toHaveCount(0)
  release()
  await expect(headingOf(page, 'Members')).toBeFocused()
  await expect(dialogOf(page)).toHaveCount(0)
})

test('menu opened again while the chosen page loads closes on a step back', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/gatherings')
  await hold(page, '**/api/members')
  await (await openMenu(page)).getByRole('link', { name: 'Members' }).click()
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(page).toHaveURL(/\/members$/)
  await openMenu(page)
  await page.goBack()
  await expect(page).toHaveURL(/\/gatherings$/)
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(menuButtonOf(page)).toBeFocused()
})

test('menu opened again while the same page loads without its filter closes when that page arrives', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members?sections=1')
  const release = await hold(page, '**/api/session')
  await outdateSession(page)
  await (await openMenu(page)).getByRole('link', { name: 'Members' }).click()
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(page).toHaveURL(/\/members$/)
  const dialog = await openMenu(page)
  await expect(dialog).toBeVisible()
  release()
  await expect(dialog).toHaveCount(0)
  await expect(menuButtonOf(page)).toBeFocused()
})

test('press on the open account menu chooses nothing while the menu around it slides out', async ({ page }) => {
  await serve(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/gatherings')
  await (await openMenu(page)).getByRole('link', { name: 'Members' }).click()
  await expect(headingOf(page, 'Members')).toBeFocused()
  const signOuts: string[] = []
  page.on('request', (request) => request.method() === 'DELETE' && signOuts.push(request.url()))
  const setPlaybackRate = await animationsOf(page)
  const dialog = await openMenu(page)
  await accountOf(dialog).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
  const signOut = await boxOf(page.getByRole('menuitem', { name: 'Sign out' }))
  await setPlaybackRate(0)
  await page.goBack()
  await expect.poll(() => dialog.evaluate((element) => element.getAnimations().length)).toBe(1)
  await expect.poll(() => boxOf(page.getByRole('menuitem', { name: 'Sign out' })), 'place of "Sign out" while the menu slides').toEqual(signOut)
  await page.getByRole('menuitem', { name: 'Sign out' }).focus()
  await page.keyboard.press('Enter')
  await page.mouse.click(signOut.left + 20, signOut.top + 20)
  await setPlaybackRate(1)
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(headingOf(page, 'Gatherings')).toBeFocused()
  expect(signOuts).toEqual([])
})

test('open account menu keeps its place when the page behind the menu scrolls', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  await accountOf(await openMenu(page)).click()
  const signOut = page.getByRole('menuitem', { name: 'Sign out' })
  await expect(signOut).toBeInViewport({ ratio: 1 })
  const place = await boxOf(signOut)
  const start = await page.evaluate(() => window.scrollY)
  for (const top of [start + 800, start]) {
    const reached = await page.evaluate(async (to) => {
      const scrolled = new Promise((resolve) => window.addEventListener('scroll', resolve, { once: true }))
      window.scrollTo(0, to)
      await scrolled
      for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame)
      return window.scrollY
    }, top)
    expect(reached).toBe(top)
    await expect.poll(() => boxOf(signOut), `place of "Sign out" with the page scrolled to ${top} px`).toEqual(place)
  }
})

test('a step back, the own member entry and the page already shown close the menu', async ({ page }) => {
  await serve(page)
  await page.route('**/api/members/1', (route) => route.fulfill({ json: members[0] }))
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/gatherings')
  await (await openMenu(page)).getByRole('link', { name: 'Members' }).click()
  await expect(headingOf(page, 'Members')).toBeFocused()
  await (await openMenu(page)).getByRole('link', { name: 'Members' }).click()
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(menuButtonOf(page)).toBeFocused()
  await openMenu(page)
  await page.goBack()
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(headingOf(page, 'Gatherings')).toBeFocused()
  await accountOf(await openMenu(page)).click()
  await page.getByRole('menuitem', { name: 'My member entry' }).click()
  await expect(page).toHaveURL(/\/members\/1$/)
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(headingOf(page, 'Ada Lovelace')).toBeFocused()
})

test('sign-in page opens without the menu and scrolls again when the session ends', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/gatherings')
  await openMenu(page)
  await page.route('**/api/session', (route) => route.fulfill({ status: 401 }))
  await outdateSession(page)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })))
  await expect(headingOf(page, 'Sign in')).toBeVisible()
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
})

test('page that loads again on its own leaves the menu open', async ({ page }) => {
  await serve(page)
  await page.route('**/api/gatherings/5', (route) => route.fulfill({ status: 500 }))
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/gatherings/5')
  await expect(headingOf(page, 'The page is not loading right now')).toBeVisible()
  await page.unroute('**/api/gatherings/5')
  await page.route('**/api/gatherings/5', (route) => route.fulfill({ json: gathering }))
  const release = await hold(page, '**/api/session')
  await outdateSession(page)
  await page.getByRole('button', { name: 'Try again' }).click()
  const dialog = await openMenu(page)
  release()
  await expect(page.locator('main h1')).toHaveText('Rehearsal weekend')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('link', { name: 'Gatherings' }).click()
  await expect(dialogOf(page)).toHaveCount(0)
})

test('choice of a language whose texts still load keeps the menu and the focus', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  const release = await hold(page, '**/api/catalogs/de')
  await accountOf(await openMenu(page)).click()
  await page.getByRole('menuitemradio', { name: 'Deutsch' }).click()
  await expect(accountOf(dialogOf(page))).toBeFocused()
  release()
  const dialog = page.getByRole('dialog', { name: 'Menü' })
  await expect(dialog.getByRole('button', { name: 'Konto von Ada Lovelace' })).toBeFocused()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
})

test('focus follows the navigation when the window crosses the width of the change', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 768, height: 844 })
  await open(page, '/members')
  await openMenu(page)
  await page.setViewportSize({ width: 1280, height: 844 })
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(sidebarOf(page).getByRole('link', { name: 'Members' })).toBeFocused()
  await page.setViewportSize({ width: 768, height: 844 })
  await expect(menuButtonOf(page)).toBeFocused()
  await page.setViewportSize({ width: 1280, height: 844 })
  await expect(sidebarOf(page).getByRole('link', { name: 'Members' })).toBeFocused()
  await page.setViewportSize({ width: 768, height: 844 })
  await expect(menuButtonOf(page)).toBeFocused()
  await openMenu(page)
  await accountOf(page).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 844 })
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(sidebarOf(page).getByRole('link', { name: 'Members' })).toBeFocused()
  await accountOf(page).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.setViewportSize({ width: 768, height: 844 })
  await expect(menuButtonOf(page)).toBeFocused()
  await page.setViewportSize({ width: 1280, height: 844 })
  await accountOf(page).focus()
  await page.setViewportSize({ width: 768, height: 844 })
  await expect(menuButtonOf(page)).toBeFocused()
})

test('form keeps focus and text when the window gets narrower', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 844 })
  await open(page, '/members/new')
  const field = page.getByLabel('First name')
  await field.fill('Clara')
  await page.setViewportSize({ width: 768, height: 844 })
  await expect(menuButtonOf(page)).toBeVisible()
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('Clara')
})

test('failed sign-out keeps the menu open and its message through the change to the sidebar', async ({ page }) => {
  await serve(page)
  await failSignOut(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  const dialog = await openMenu(page)
  await accountOf(dialog).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  const message = dialog.getByRole('alert')
  await expect(message).toHaveText(failure)
  await expect(accountOf(dialog)).toBeFocused()
  const gap = (await boxOf(accountOf(dialog))).top - (await boxOf(message)).bottom
  expect(gap, 'message directly above the trigger').toBeLessThanOrEqual(8)
  expect(gap).toBeGreaterThanOrEqual(0)
  await page.setViewportSize({ width: 1280, height: 844 })
  await expect(dialogOf(page)).toHaveCount(0)
  await expect(sidebarOf(page).getByRole('alert')).toHaveText(failure)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(menuButtonOf(page)).toBeVisible()
  await expect(page.getByRole('banner').getByRole('alert')).toHaveText(failure)
  await openMenu(page)
  await expect(page.getByText(failure)).toHaveCount(1)
})

test('sign-out that fails after the menu was closed shows its message in the header', async ({ page }) => {
  await serve(page)
  const release = await hold(page, '**/api/session', 'DELETE')
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/members')
  await accountOf(await openMenu(page)).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialogOf(page)).toHaveCount(0)
  release(500)
  await expect(page.getByRole('banner').getByRole('alert')).toHaveText(failure)
  await expect(menuButtonOf(page)).toBeFocused()
  expect(await scrollsOnlyVertically(page)).toBe(true)
})

for (const width of [1280, 390]) {
  test(`sign-out leaves no trace of the organizer area at ${width} px`, async ({ page }) => {
    await serve(page)
    let signedOut = false
    await page.route('**/api/session', (route) => {
      if (route.request().method() === 'DELETE') {
        signedOut = true
        return route.fulfill({ status: 204 })
      }
      return signedOut ? route.fulfill({ status: 401 }) : route.fallback()
    })
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/members')
    await expect(page.getByText('Sign out')).toHaveCount(0)
    if (width === 390) await openMenu(page)
    await accountOf(page).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(headingOf(page, 'Sign in')).toBeVisible()
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(accountOf(page)).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'To the gatherings' })).toHaveCount(0)
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
  })
}

test('account menu opens above its trigger', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await open(page, '/members')
  await accountOf(page).click()
  const menu = await boxOf(page.getByRole('menu'))
  expect(menu.bottom).toBeLessThanOrEqual((await boxOf(accountOf(page))).top)
  expect(menu.top).toBeGreaterThanOrEqual(0)
})

test('account menu leaves a long page with a bar at its lower edge where it is', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await open(page, '/projects/7/line-up')
  await expect(page.locator('[data-slot=action-bar]')).toBeVisible()
  const place = () => page.evaluate(() => window.scrollY)
  await sidebarOf(page).getByRole('link', { name: 'Settings' }).focus()
  await page.keyboard.press('Tab')
  await expect(accountOf(page)).toBeFocused()
  expect(await place(), 'after Tab').toBe(0)
  for (const press of [() => accountOf(page).click(), () => page.keyboard.press('Enter')]) {
    await press()
    await expect(page.getByRole('menu')).toBeVisible()
    expect(await place(), 'after opening').toBe(0)
    await page.keyboard.press('Escape')
    await expect(accountOf(page)).toBeFocused()
    expect(await place(), 'after closing').toBe(0)
  }
})

test('account menu stays inside a low window when the dialog scrolls under it', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 320, height: 256 })
  await open(page, '/members')
  await enlargeText(page)
  const dialog = await openMenu(page)
  await accountOf(dialog).click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  const inside = async () => {
    const box = await boxOf(menu)
    return box.top >= 0 && box.bottom <= 256 && box.left >= 0 && box.right <= 320
  }
  expect(await inside()).toBe(true)
  for (const scrolled of [80, 0]) {
    await scrollerOf(dialog).evaluate((element, top) => element.scrollTo(0, top), scrolled)
    await expect.poll(() => scrollerOf(dialog).evaluate((element) => element.scrollTop)).toBe(scrolled)
    await expect.poll(inside, `scrolled to ${scrolled} px`).toBe(true)
  }
})

test.describe('opening press', () => {
  test.use({ hasTouch: true })
  for (const pointer of ['mouse', 'finger'] as const) {
    test(`${pointer} that opens the account menu over its trigger chooses no entry`, async ({ page }) => {
      await serve(page)
      await page.setViewportSize({ width: 320, height: 256 })
      await open(page, '/members')
      await enlargeText(page)
      const dialog = await openMenu(page)
      await accountOf(dialog).focus()
      await page.keyboard.press('Enter')
      const menu = page.getByRole('menu')
      await expect(menu).toBeVisible()
      const trigger = await boxOf(accountOf(dialog))
      const entries = await Promise.all((await page.locator('[role^=menuitem]').all()).map(boxOf))
      const overlaps = entries.map((entry) => ({ top: Math.max(entry.top, trigger.top), bottom: Math.min(entry.bottom, trigger.bottom, 256) }))
      const overlap = overlaps.find(({ top, bottom }) => bottom - top > 4)
      expect(overlap, 'entry over the trigger').toBeDefined()
      const [x, y] = [(trigger.left + trigger.right) / 2, (overlap!.top + overlap!.bottom) / 2]
      await page.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)
      const { press, release } = await pointerAt(page, pointer, x, y)
      await press()
      await expect(menu).toBeVisible()
      const entryUnderPointer = () => page.evaluate(([left, top]) => document.elementFromPoint(left!, top!)?.closest('[role^=menuitem]')?.textContent, [x, y])
      await expect.poll(entryUnderPointer, 'entry under the pointer').toBeTruthy()
      await release()
      await expect(menu).toBeVisible()
      await expect(page).toHaveURL(/\/members$/)
      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
      const own = page.getByRole('menuitem', { name: 'My member entry' })
      await (pointer === 'finger' ? own.tap() : own.click())
      await expect(page).toHaveURL(/\/members\/1$/)
    })
  }
})

for (const [width, height] of [
  [1280, 500],
  [844, 390],
  [320, 568],
  [320, 256],
] as const) {
  test(`account menu lies inside the window at ${width} by ${height} px with enlarged text`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width, height })
    await open(page, '/members')
    await enlargeText(page)
    const dialog = await openMenu(page)
    await accountOf(dialog).focus()
    await page.keyboard.press('Enter')
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    const box = await boxOf(menu)
    expect(Math.min(box.left, box.top), 'left and upper edge').toBeGreaterThanOrEqual(0)
    expect(box.right, 'right edge').toBeLessThanOrEqual(width)
    expect(box.bottom, 'lower edge').toBeLessThanOrEqual(height)
    if (height === 256) {
      near(box.top, 16, 'room above the menu')
      near(box.bottom, height - 16, 'room below the menu')
      expect(box.bottom, 'menu covers the trigger').toBeGreaterThan((await boxOf(accountOf(dialog))).top)
    }
    await expect(page.getByRole('menuitem', { name: 'My member entry' })).toBeInViewport({ ratio: 1 })
    for (const entry of [
      page.getByRole('menuitem', { name: 'My member entry' }),
      page.getByRole('menuitemradio', { name: 'Deutsch' }),
      page.getByRole('menuitemradio', { name: 'English' }),
      page.getByRole('menuitem', { name: 'Sign out' }),
    ]) {
      await expect(entry).toBeFocused()
      await expect(entry).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('ArrowDown')
    }
  })
}

for (const path of ['/members', '/gatherings/5/edit']) {
  test(`axe finds nothing in the sidebar, in the header of a phone and in the open menu on ${path}`, async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    await open(page, path)
    expect(await violations(page), 'sidebar').toEqual([])
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(menuButtonOf(page)).toBeVisible()
    expect(await violations(page), 'header of a phone').toEqual([])
    await openMenu(page)
    expect(await violations(page), 'open menu').toEqual([])
  })
}

test('personal link with a session leads to the gatherings', async ({ page }) => {
  await serve(page)
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/invitation#unknown')
    const header = page.getByRole('banner')
    await expect(header.getByText('Adunata')).toBeVisible()
    await expect(header.getByLabel('Language')).toBeVisible()
    expect(await scrollsOnlyVertically(page)).toBe(true)
    await header.getByRole('link', { name: 'To the gatherings' }).click()
    await expect(headingOf(page, 'Gatherings')).toBeFocused()
  }
})
