import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const dist = new URL('../dist/', import.meta.url)
const origin = 'https://adunata.kammerchor-wernigerode.de'
const pages = ['index.html', 'selbst-betreiben.html', '404.html']
const addresses = [`${origin}/`, `${origin}/selbst-betreiben`]
const revision = process.env.DOCS_REVISION || 'main'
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

function stylesOf(page) {
  const html = read(page)
  const linked = [...html.matchAll(/<link[^>]*\srel="stylesheet"[^>]*>/g)].map(([tag]) => read(tag.match(/\shref="\/([^"]*)"/)[1]))
  const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1])
  return [...linked, ...inline].join('\n')
}

function locations(sitemap) {
  return [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1])
}

function isForeign(address) {
  return /^(?:https?:)?\/\//i.test(address) && new URL(address, origin).origin !== origin
}

for (const page of ['index.html', '404.html']) {
  test(`the ground of ${page} covers the salmon that fills the strip below the foot on iOS`, () => {
    const styles = stylesOf(page)
    const rules = [...styles.matchAll(/([^{}]*)\{([^{}]*)\}/g)]
      .filter(([, selectors]) => selectors.split(',').some((selector) => selector.trim() === 'body'))
      .map(([, , declarations]) => declarations)
      .join(';')
    assert.match(styles, /@supports[^{]*-webkit-touch-callout/)
    assert.match(rules, /background-image:\s*linear-gradient/)
    assert.match(rules, /animation-timeline:\s*scroll\(/)
    assert.doesNotMatch(rules, /(?:^|[;\s])(?:background|animation):/)
  })
}

for (const page of pages) {
  test(`${page} declares German as its language`, () => {
    assert.match(read(page), /<html[^>]*\slang="de"/)
  })

  test(`${page} loads nothing from another host`, () => {
    const html = read(page)
    assert.deepEqual([...resourcesOfTags(html), ...resourcesOfStyles(html)].filter(isForeign), [])
  })

  test(`every file that the head of ${page} names exists`, () => {
    const head = read(page).split('</head>')[0]
    const metadata = [...head.matchAll(/\scontent="(https:[^"]*)"/g)].map((match) => match[1])
    const files = [...resourcesOfTags(head), ...metadata]
      .map((address) => address.replace(origin, ''))
      .filter((address) => address.startsWith('/') && address.includes('.'))
    assert.deepEqual(files.filter((file) => !existsSync(new URL(`.${file}`, dist))), [])
  })

  test(`${page} holds a strict policy and no style that it blocks`, () => {
    const html = read(page)
    const policy = html.match(/<meta http-equiv="content-security-policy" content="([^"]*)"/)?.[1] ?? ''
    const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => createHash('sha256').update(match[1]).digest('base64'))
    assert.match(policy, /default-src 'none'/)
    assert.doesNotMatch(policy, /unsafe|https?:|\*/)
    assert.deepEqual(styles.filter((hash) => !policy.includes(`'sha256-${hash}'`)), [])
    assert.deepEqual(html.match(/<[a-z][^>]*\sstyle=/gi) ?? [], [])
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

test('robots.txt names a sitemap that lists every page', () => {
  const robots = read('robots.txt')
  assert.match(robots, /^Sitemap: \S+$/m)
  const [, index] = robots.match(/^Sitemap: (\S+)$/m)
  const sitemaps = locations(read(index.replace(`${origin}/`, '')))
  assert.deepEqual(sitemaps.flatMap((sitemap) => locations(read(sitemap.replace(`${origin}/`, '')))), addresses)
})

test('llms.txt links to every page', () => {
  const links = [...read('llms.txt').matchAll(/^- \[[^\]]+\]\(([^)]+)\)/gm)].map((match) => match[1])
  assert.deepEqual(addresses.filter((address) => !links.includes(address)), [])
})

test('every link to a guide names the revision of the build', () => {
  const links = [...pages, 'llms.txt'].flatMap((file) => read(file).match(/https:[^\s")]*\/docs\/operating\/[^\s")]*/g) ?? [])
  assert.equal(links.length, 4)
  assert.deepEqual(links.filter((link) => !link.includes(`/${revision}/docs/`)), [])
})

test('both pages and llms.txt say that Adunata is in development until a stable release exists', () => {
  const noticed = ['index.html', 'selbst-betreiben.html', 'llms.txt'].map((file) => read(file).includes('Adunata ist noch in Entwicklung'))
  assert.deepEqual(noticed, Array(3).fill(revision === 'main'))
})

test('the page for operators and llms.txt say what the development means for them', () => {
  const statements = ['Ein stabiles Release-Binary gibt es noch nicht.', 'kann sich das Datenbankschema inkompatibel ändern', 'nicht für den Produktivbetrieb']
  const missing = ['selbst-betreiben.html', 'llms.txt'].flatMap((file) => statements.filter((statement) => !read(file).includes(statement)))
  assert.deepEqual(missing, revision === 'main' ? [] : [...statements, ...statements])
})

test('every linked guide exists in the revision that the links name', () => {
  const guides = [...`${read('selbst-betreiben.html')}${read('llms.txt')}`.matchAll(/\/(docs\/operating\/[^\s")]*)/g)].map((match) => match[1])
  const commit = revision === 'main' ? 'HEAD' : revision
  assert.deepEqual(guides.filter((guide) => spawnSync('git', ['cat-file', '-e', `${commit}:${guide}`]).status !== 0), [])
})

test('every icon of the manifest exists', () => {
  const { icons } = JSON.parse(read('site.webmanifest'))
  assert.deepEqual(icons.map(({ src }) => src).filter((src) => !existsSync(new URL(`.${src}`, dist))), [])
})

test('licenses.txt holds the license texts of typeface and GitHub mark', () => {
  const licenses = read('licenses.txt')
  assert.match(licenses, /SIL OPEN FONT LICENSE Version 1\.1/)
  assert.match(licenses, /Copyright \(c\) \d+ GitHub Inc\./)
})
