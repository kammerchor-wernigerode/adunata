/// <reference lib="dom" />
import { expect, type Locator, type Page } from '../support/fixtures.ts'
import { untilSettled } from '../support/settled.ts'

type Part = { name: string; top: number }

type Comparison = { frame: Locator; release: () => void; content: Locator; comesWithAnswer?: string[] }

const toleranceInPixels = 1

async function firstPartOfEachName(page: Page): Promise<Part[]> {
  const parts = await page.locator('main [data-part]').evaluateAll((elements) =>
    elements
      .filter((element) => element.checkVisibility())
      .map((element) => ({ name: element.getAttribute('data-part')!, top: element.getBoundingClientRect().top + window.scrollY })),
  )
  return parts.filter(({ name }, index) => parts.findIndex((part) => part.name === name) === index)
}

const scrolledBy = (page: Page) => page.evaluate(() => window.scrollY)

function barsOutsideParts(frame: Locator): Promise<string[]> {
  return frame.locator('[data-slot=skeleton]').evaluateAll((bars) => bars.filter((bar) => bar.checkVisibility() && !bar.closest('[data-part]')).map((bar) => bar.getAttribute('class') ?? ''))
}

function shifts(before: Part[], after: Part[]): string[] {
  return before.flatMap(({ name, top }, index) => {
    const loaded = after[index]!.top
    return Math.abs(top - loaded) > toleranceInPixels ? [`${name} moves from ${top} to ${loaded}`] : []
  })
}

export async function expectShapeKept(page: Page, { frame, release, content, comesWithAnswer = [] }: Comparison): Promise<void> {
  await expect(frame).toBeVisible()
  await untilSettled(page)
  const scrolledBefore = await scrolledBy(page)
  const before = await firstPartOfEachName(page)
  expect(before, 'parts of the skeleton').not.toEqual([])
  expect(await barsOutsideParts(frame), 'bars that belong to no part').toEqual([])
  release()
  await expect(content).toBeVisible()
  await untilSettled(page)
  expect(await scrolledBy(page), 'place of the window after the data arrived').toBe(scrolledBefore)
  const after = await firstPartOfEachName(page)
  const names = after.map(({ name }) => name)
  expect(names.filter((name) => !comesWithAnswer.includes(name)), 'parts of the content that the skeleton stands for').toEqual(before.map(({ name }) => name))
  expect(names.filter((name) => comesWithAnswer.includes(name)), 'parts that come with the answer').toEqual(comesWithAnswer)
  const firstThatComes = comesWithAnswer.length > 0 ? names.indexOf(comesWithAnswer[0]!) : names.length
  expect(shifts(before.slice(0, firstThatComes), after), 'parts that move when the data arrive').toEqual([])
}
