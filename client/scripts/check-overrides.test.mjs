import { expect, it } from 'vitest'
import { packageOf } from './check-overrides.mjs'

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
