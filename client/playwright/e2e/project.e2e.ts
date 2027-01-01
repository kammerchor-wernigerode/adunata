/// <reference lib="dom" />
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { AxeBuilder } from '@axe-core/playwright'
import { tokenColour } from '../support/fill.ts'
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { checkTriggerSpanningCard } from '../support/foldTrigger.ts'
import { session } from './session.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US' })

const root = path.resolve(import.meta.dirname, '../../..')

/** Runs SQL in the database of the test stack and returns what it prints. The tests write the links themselves, because the invite route invites active members only and the tests need inactive members and fixed secrets. */
function sql(statement: string): string {
  const composeProject = process.env.ADUNATA_E2E_COMPOSE_PROJECT
  if (!composeProject) throw new Error('ADUNATA_E2E_COMPOSE_PROJECT is missing, run the tests with pnpm run e2e')
  return execFileSync('docker', ['compose', '-p', composeProject, 'exec', '-T', 'postgres', 'psql', '-U', 'adunata', '-d', 'adunata', '-v', 'ON_ERROR_STOP=1', '-q', '-t', '-A', '-c', statement], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
    .toString()
    .trim()
}

const lengths = [1, 3, 7, 14]
/** Stores a project with gatherings of 1, 3, 7 and 14 days in turn, a member with a link to it and, for a member of the line-up, an accepted member of 100 characters at the first gathering. Returns the secret of the link. The members are inactive, and a link keeps working for an inactive member. */
function project({ name, gatherings, inLineUp = false }: { name: string; gatherings: number; inLineUp?: boolean }): string {
  const secret = randomBytes(32).toString('hex')
  const rows = Array.from({ length: gatherings }, (_, index) => {
    const first = 10 + index * 20
    const title = index === 0 ? `Probenwochenende ${'mit Kantaten und Motetten '.repeat(5)}` : `Probe ${index + 1}`
    return `('${title}', ARRAY['Kloster Drübeck'], CURRENT_DATE + ${first}, CURRENT_DATE + ${first + lengths[index % 4]! - 1})`
  })
  const lineUp = inLineUp
    ? `, line_up AS (INSERT INTO participation.line_ups (project_id, member_id) SELECT project.id, member.id FROM project, member UNION ALL SELECT project.id, other.id FROM project, other),
      placed AS (INSERT INTO participation.invitations (gathering_id, member_id, notified) SELECT gathering.id, member.id, false FROM gathering, member RETURNING id),
      first_gathering AS (SELECT id FROM gathering ORDER BY id LIMIT 1),
      other_invitation AS (INSERT INTO participation.invitations (gathering_id, member_id, notified) SELECT first_gathering.id, other.id, true FROM first_gathering, other RETURNING id),
      other_response AS (INSERT INTO participation.responses (invitation_id, status, beds, car, needs_ride, changed_by) SELECT id, 'accepted', 'none', false, false, 'member' FROM other_invitation)`
    : ''
  sql(`WITH project AS (INSERT INTO planning.projects (name, description) VALUES ('${name}', 'Wir proben Bach, BWV 248.') RETURNING id),
    member AS (INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('Clara', 'Schulz', 'clara-${secret.slice(0, 12)}@example.org', 'en', false) RETURNING id),
    other AS (INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('${'A'.repeat(100)}', 'Becker', 'anna-${secret.slice(0, 12)}@example.org', 'en', false) RETURNING id),
    gathering AS (INSERT INTO planning.gatherings (title, places, first_day, last_day) VALUES ${rows.join(', ')} RETURNING id),
    joined AS (INSERT INTO planning.gathering_projects (gathering_id, project_id) SELECT gathering.id, project.id FROM gathering, project),
    link AS (INSERT INTO participation.project_links (project_id, member_id, secret_hash, asked) SELECT project.id, member.id, sha256('${secret}'::bytea), ${!inLineUp} FROM project, member)
    ${lineUp}
    SELECT 1`)
  return secret
}

function invitationAfterDeadline(): string {
  const secret = randomBytes(32).toString('hex')
  sql(`WITH member AS (INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('Clara', 'Schulz', 'late-${secret.slice(0, 12)}@example.org', 'en', false) RETURNING id),
    gathering AS (INSERT INTO planning.gatherings (title, places, first_day, last_day, response_deadline_days) VALUES ('Probe', ARRAY['Kloster Drübeck'], CURRENT_DATE + 10, CURRENT_DATE + 10, 30) RETURNING id)
    INSERT INTO participation.invitations (gathering_id, member_id, secret_hash, notified) SELECT gathering.id, member.id, sha256('${secret}'::bytea), true FROM gathering, member`)
  return secret
}

/** Adds a gathering that ended a month ago to the project of a name and returns the id of the project. */
function addPastGathering(name: string): string {
  return sql(`WITH gathering AS (INSERT INTO planning.gatherings (title, places, first_day, last_day) VALUES ('Probe davor', ARRAY['Kloster Drübeck'], CURRENT_DATE - 30, CURRENT_DATE - 28) RETURNING id),
    project AS (SELECT id FROM planning.projects WHERE name = '${name}'),
    joined AS (INSERT INTO planning.gathering_projects (gathering_id, project_id) SELECT gathering.id, project.id FROM gathering, project)
    SELECT id FROM project`)
}

const longLastName = 'L'.repeat(100)

/** Stores a project with two upcoming gatherings and an empty line-up, and `count` asked members. The first holds the longest row: it is active, has a last name of 100 characters, declines both gatherings and has a failed mail of the project. The others are inactive. Returns the id of the project. */
function askedProject(count: number): string {
  const tag = randomBytes(6).toString('hex')
  return sql(`WITH project AS (INSERT INTO planning.projects (name) VALUES ('Asked ${tag}') RETURNING id),
    gathering AS (INSERT INTO planning.gatherings (title, places, first_day, last_day) VALUES ('Probe 1', ARRAY['Kloster Drübeck'], CURRENT_DATE + 10, CURRENT_DATE + 10), ('Probe 2', ARRAY['Kloster Drübeck'], CURRENT_DATE + 20, CURRENT_DATE + 20) RETURNING id),
    joined AS (INSERT INTO planning.gathering_projects (gathering_id, project_id) SELECT gathering.id, project.id FROM gathering, project),
    member AS (INSERT INTO roster.members (first_name, last_name, mail, language, active) SELECT 'Asked', CASE WHEN n = 1 THEN '${longLastName}' ELSE 'Member ' || n END, 'asked-' || n || '-${tag}@example.org', 'en', n = 1 FROM generate_series(1, ${count}) AS n RETURNING id, active),
    link AS (INSERT INTO participation.project_links (project_id, member_id, asked) SELECT project.id, member.id, true FROM project, member),
    declined AS (INSERT INTO participation.asked_declines (project_id, member_id, gathering_id) SELECT project.id, member.id, gathering.id FROM project, member, gathering WHERE member.active),
    mailed AS (INSERT INTO delivery.messages (reference, member_id, failed_at) SELECT 'project/' || project.id, member.id, now() FROM project, member WHERE member.active)
    SELECT id FROM project`)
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
  await untilSettled(page)
  const fitting = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  return fitting
}

/** Checks a page at 320 px, at 390 px with the text at 200 %, at 1280 px and in light and dark. */
async function checkPage(page: Page, name: string): Promise<void> {
  expect(await fits(page, 320, ''), `${name} at 320 px`).toBe(true)
  expect(await fits(page, 390, '200%'), `${name} at 390 px with text at 200 %`).toBe(true)
  expect(await fits(page, 1280, ''), `${name} at 1280 px`).toBe(true)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    expect(await violations(page), `${name} in ${colorScheme} mode`).toEqual([])
  }
  await page.emulateMedia({ colorScheme: 'light' })
}

async function cardEdgesInForcedColours(page: Page): Promise<boolean> {
  await page.emulateMedia({ forcedColors: 'active' })
  const edges = await page.locator('section[aria-labelledby]').evaluateAll((elements) => elements.map((element) => getComputedStyle(element).borderTopWidth))
  await page.emulateMedia({ forcedColors: 'none' })
  return edges.length > 0 && edges.every((edge) => edge !== '0px')
}

async function wholeInside(page: Page, text: string): Promise<boolean> {
  return page
    .getByRole('main')
    .getByText(text, { exact: false })
    .first()
    .evaluate((element) => {
      const box = element.getBoundingClientRect()
      return box.left >= 0 && box.right <= document.documentElement.clientWidth && element.scrollWidth <= element.clientWidth + 1
    })
}

const longName = `Barockes Weihnachtsprojekt mit Kantaten, Motetten und Gästen aus dem Partnerensemble der Elbaue ${'x'.repeat(4)}`

test('page of a project for an asked member with 1, 4 and 12 gatherings', async ({ page }) => {
  expect(longName).toHaveLength(100)
  for (const [count, name] of [
    [1, 'Schöpfung'],
    [4, 'Messias'],
    [12, longName],
  ] as const) {
    await page.goto(`/project#${project({ name, gatherings: count })}`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByRole('radiogroup')).toHaveCount(count)
    await checkPage(page, `page with ${count} gatherings`)
    expect(await cardEdgesInForcedColours(page), `cards of ${count} gatherings in forced colours`).toBe(true)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await untilSettled(page)
  expect(await wholeInside(page, longName), 'name of 100 characters at 390 px with text at 200 %').toBe(true)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })

  await page.setViewportSize({ width: 320, height: 844 })
  await untilSettled(page)
  const choice = page.getByRole('radiogroup').first()
  const tops = await choice.getByRole('radio').evaluateAll((radios) => radios.map((radio) => radio.getBoundingClientRect().top))
  expect(new Set(tops).size, 'Yes, Maybe and No one below the other in a narrow card').toBe(3)
  await page.setViewportSize({ width: 1280, height: 800 })
  await untilSettled(page)
  const wide = await choice.getByRole('radio').evaluateAll((radios) => radios.map((radio) => radio.getBoundingClientRect().top))
  expect(new Set(wide).size, 'Yes, Maybe and No side by side in a wide card').toBe(1)
})

async function circles(answers: Locator): Promise<{ fill: string; edge: string; icon: string }[]> {
  return answers.locator('span[aria-hidden="true"]').evaluateAll((signs) =>
    signs.map((sign) => {
      const { backgroundColor, borderTopColor, color } = getComputedStyle(sign)
      return { fill: backgroundColor, edge: borderTopColor, icon: color }
    }),
  )
}

async function circleLooks(page: Page) {
  const primary = await tokenColour(page, '--primary')
  return {
    outlined: { fill: await tokenColour(page, '--card'), edge: await tokenColour(page, '--input'), icon: await tokenColour(page, '--foreground') },
    filled: { fill: primary, edge: primary, icon: await tokenColour(page, '--primary-foreground') },
  }
}

test('only the circle of the chosen answer is filled', async ({ page }) => {
  await page.goto(`/project#${project({ name: 'Magnificat', gatherings: 1 })}`)
  const answers = page.getByRole('radiogroup').first().getByRole('radio')
  await expect(answers).toHaveCount(3)
  const { outlined, filled } = await circleLooks(page)
  expect(await circles(answers), 'circles before a choice').toEqual([outlined, outlined, outlined])
  await page.getByRole('radio', { name: 'Maybe' }).click()
  expect(await circles(answers), 'circles after Maybe').toEqual([outlined, filled, outlined])
  await page.getByRole('radio', { name: 'No', exact: true }).click()
  expect(await circles(answers), 'circles after No').toEqual([outlined, outlined, filled])
  await page.getByRole('radio', { name: 'Yes', exact: true }).click()
  expect(await circles(answers), 'circles after Yes').toEqual([filled, outlined, outlined])
})

test('circle of "I decline" is filled only while the button is pressed', async ({ page }) => {
  await page.goto(`/invitation#${invitationAfterDeadline()}`)
  const decline = page.getByRole('button', { name: 'I decline' })
  await expect(decline).toBeVisible()
  const { outlined, filled } = await circleLooks(page)
  expect(await circles(decline), 'circle before a press').toEqual([outlined])
  await decline.click()
  expect(await circles(decline), 'circle after a press').toEqual([filled])
  await decline.click()
  expect(await circles(decline), 'circle after a second press').toEqual([outlined])
})

test('first Yes of an asked member joins the line-up', async ({ page }) => {
  await page.goto(`/project#${project({ name: 'Johannespassion', gatherings: 4 })}`)
  const card = page.getByRole('region', { name: 'Probe 3' })
  await card.getByRole('radio', { name: 'Yes' }).click()
  await card.getByRole('radio', { name: 'Neither' }).click()
  await card.getByRole('radio', { name: 'No car' }).click()
  await checkPage(page, 'card with an open form')
  await card.getByRole('button', { name: 'Save response' }).click()
  await expect(card.getByText('Your response: Yes, without a car. With it you are now in the line-up.')).toBeFocused()
  await expect(page.getByText(/^Hello Clara, you are in the line-up of this project\./)).toBeVisible()
  await checkPage(page, 'page after the first Yes')
})

test('page of a project for a member of the line-up and of an invalid link', async ({ page }) => {
  await page.goto(`/project#${project({ name: 'Matthäuspassion', gatherings: 4, inLineUp: true })}`)
  const first = page.getByRole('region', { name: /^Probenwochenende/ })
  await first.getByRole('radio', { name: 'Maybe' }).click()
  await first.getByRole('radio', { name: 'Neither' }).click()
  await first.getByRole('radio', { name: 'No car' }).click()
  await first.getByRole('button', { name: 'Save response' }).click()
  await expect(first.getByText('Your response: Maybe, without a car')).toBeFocused()
  await first.getByRole('button', { name: 'Who is coming' }).click()
  await expect(first.getByText('A'.repeat(100), { exact: false })).toBeVisible()
  await checkPage(page, 'page of a member of the line-up')
  expect(await cardEdgesInForcedColours(page), 'cards in forced colours').toBe(true)

  await page.goto(`/project#${'0'.repeat(64)}`)
  await expect(page.getByRole('heading', { level: 1, name: 'This link is not valid' })).toBeVisible()
  await checkPage(page, 'page of an invalid link to a project')
})

test('trigger "Past" of a member shares the edges of its card', async ({ page }) => {
  const name = `Lukaspassion ${randomBytes(6).toString('hex')}`
  const secret = project({ name, gatherings: 1 })
  addPastGathering(name)
  await page.goto(`/project#${secret}`)
  await checkTriggerSpanningCard(page, page.getByRole('button', { name: 'Past (1)' }), 'trigger "Past (1)"')
})

test.describe('page of a project for organizers', () => {
  test.use({ storageState: session })

  test('trigger "Past and cancelled" shares the edges of its card', async ({ page }) => {
    const name = `Markuspassion ${randomBytes(6).toString('hex')}`
    project({ name, gatherings: 1 })
    await page.goto(`/projects/${addPastGathering(name)}`)
    await checkTriggerSpanningCard(page, page.getByRole('button', { name: 'Past and cancelled (1)' }), 'trigger "Past and cancelled (1)"')
  })

  test('trigger "More upcoming gatherings" shares the edges of its card', async ({ page }) => {
    const name = `Johannespassion ${randomBytes(6).toString('hex')}`
    project({ name, gatherings: 5 })
    await page.goto(`/projects/${sql(`SELECT id FROM planning.projects WHERE name = '${name}'`)}`)
    await checkTriggerSpanningCard(page, page.getByRole('button', { name: 'More upcoming gatherings (2)' }), 'trigger "More upcoming gatherings (2)"')
  })

  test('section "Asked" with 0, 1, 18 and 60 asked members, open and folded', async ({ page }) => {
    for (const count of [0, 1, 18, 60]) {
      await page.goto(`/projects/${askedProject(count)}`)
      await expect(page.getByRole('heading', { level: 2, name: 'Line-up (0)' })).toBeVisible()
      if (count === 0) {
        await expect(page.getByRole('button', { name: /^Asked/ })).toHaveCount(0)
        await checkPage(page, 'page without asked members')
        continue
      }
      const trigger = page.getByRole('button', { name: `Asked (${count})` })
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      const longest = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: `Asked ${longLastName}` }) })
      await expect(longest).toContainText('declines 2 gatherings')
      await expect(longest).toContainText('mail failed')
      await expect(page.getByRole('button', { name: 'Invite again' })).toBeVisible()
      await checkPage(page, `page with ${count} asked members open`)
      await page.setViewportSize({ width: 390, height: 844 })
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%'
      })
      await untilSettled(page)
      expect(await wholeInside(page, longLastName), `last name of 100 characters at 390 px with text at 200 % with ${count} asked members`).toBe(true)
      await page.evaluate(() => {
        document.documentElement.style.fontSize = ''
      })
      await page.setViewportSize({ width: 1280, height: 800 })
      await untilSettled(page)
      await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await checkPage(page, `page with ${count} asked members folded`)
    }
  })
})
