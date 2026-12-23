import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const dist = new URL('../dist/', import.meta.url)
const pages = ['index.html', 'selbst-betreiben.html']
const footLinks = {
  Impressum: 'https://kammerchor-wernigerode.de/impressum/',
  Datenschutz: 'https://kammerchor-wernigerode.de/datenschutz/',
}

function read(file) {
  assert.ok(existsSync(new URL(file, dist)), `${file} is missing in dist/`)
  return readFileSync(new URL(file, dist), 'utf8')
}

function builtFiles(extension) {
  return readdirSync(dist, { recursive: true }).filter((file) => file.endsWith(extension))
}

function resourcesOfTags(html) {
  const tags = html.match(/<(?!a\s)[a-z](?:"[^"]*"|'[^']*'|[^>"'])*>/gi) ?? []
  const values = tags.flatMap((tag) => [...tag.matchAll(/\s(?:src|srcset|imagesrcset|href|xlink:href|poster|data)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)])
  return values.flatMap(([, double, single, bare]) => (double ?? single ?? bare).split(',')).map((value) => value.trim())
}

function resourcesOfStyles(text) {
  const imageSets = (text.match(/image-set\([^;}]*/gi) ?? []).flatMap((set) => [...set.matchAll(/["']([^"']+)["']/g)])
  const addresses = text.matchAll(/(?:@import\s*(?:url\(\s*)?|url\(\s*)["']?([^"')\s;]+)/gi)
  return [...addresses, ...imageSets].map((match) => match[1])
}

function isForeign(address) {
  return /^(?:https?:)?\/\//i.test(address)
}

for (const page of pages) {
  test(`${page} declares German as its language`, () => {
    assert.match(read(page), /<html[^>]*\slang="de"/)
  })

  test(`${page} loads nothing from another host`, () => {
    const html = read(page)
    assert.deepEqual([...resourcesOfTags(html), ...resourcesOfStyles(html)].filter(isForeign), [])
  })

  test(`${page} runs no script`, () => {
    assert.doesNotMatch(read(page), /<script(?![^>]*type="application\/ld\+json")/)
  })

  test(`the foot of ${page} links to imprint and privacy notice`, () => {
    const foot = read(page).match(/<footer[\s\S]*<\/footer>/)?.[0] ?? ''
    const links = Object.fromEntries([...foot.matchAll(/<a\s[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map(([, href, text]) => [text.trim(), href]))
    assert.deepEqual(links, footLinks)
  })
}

test('no stylesheet loads anything from another host', () => {
  assert.deepEqual(builtFiles('.css').flatMap((file) => resourcesOfStyles(read(file))).filter(isForeign), [])
})

test('the license text of the typeface ships next to its font files', () => {
  assert.notDeepEqual(builtFiles('.woff2').filter((file) => file.startsWith('_astro/familjen-grotesk')), [])
  assert.match(read('_astro/familjen-grotesk-license.txt'), /SIL OPEN FONT LICENSE Version 1\.1/)
})
