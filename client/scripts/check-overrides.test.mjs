import { expect, it } from 'vitest'
import { exactReleases, packageOf } from './check-overrides.mjs'

it.each([
  ['minimatch', 'minimatch'],
  ['minimatch@^9', 'minimatch'],
  ['minimatch@>=9 <10', 'minimatch'],
  ['@babel/core', '@babel/core'],
  ['@babel/core@7.0.0', '@babel/core'],
  ['shadcn@4>@babel/core@>=7', '@babel/core'],
])('finds the package that the selector %s overrides', (selector, name) => {
  expect(packageOf(selector)).toBe(name)
})

it.each([
  ['picomatch@4.0.8', [{ name: 'picomatch', version: '4.0.8' }]],
  ['@babel/core@7.0.0-rc.1', [{ name: '@babel/core', version: '7.0.0-rc.1' }]],
  ['picomatch@4.0.3 || 4.0.2', [{ name: 'picomatch', version: '4.0.3' }, { name: 'picomatch', version: '4.0.2' }]],
  ['picomatch', []],
  ['@babel/*', []],
])('finds the releases that the exclusion %s names', (exclusion, releases) => {
  expect(exactReleases(exclusion)).toEqual(releases)
})
