import { RuleTester } from 'oxlint/plugins-dev'
import { describe, it } from 'vitest'
import structure from './structure.mjs'

RuleTester.describe = describe
RuleTester.it = it

const client = `${import.meta.dirname}/..`
const tester = new RuleTester({ cwd: client, languageOptions: { sourceType: 'module', parserOptions: { lang: 'tsx' } } })

function inFile(filename, code) {
  return { filename: `${client}/src/${filename}`, code }
}

function fails(filename, code, messageId) {
  return { ...inFile(filename, code), errors: [{ messageId }] }
}

tester.run('imports', structure.rules.imports, {
  valid: [
    inFile('routes/gatherings/-components/Row.tsx', "import { StatusBadge } from '@/participation/StatusBadge'"),
    inFile('participation/StatusBadge.tsx', "import { Section } from '@/components/Section'"),
    inFile('participation/invite/ChoiceStep.tsx', "import { matchesName } from '@/roster/matchesName'"),
    inFile('routes/gatherings/$gatheringId/index.tsx', "import { Row } from '../-components/Row'"),
    inFile('routes/gatherings/-components/Row.tsx', "import { Period } from './Period'"),
    inFile('routes/gatherings/index.tsx', "import { rows } from './-rows'"),
    inFile('participation/invite/Jump.tsx', 'const jump = <Link from={Route.fullPath} to="../../routes/projects" />\nconst mock = go(\'@/routes/projects/-rows\')'),
    inFile('components/Section.test.tsx', "import { renderApp } from '@/testing/app'"),
    inFile('testing/app.tsx', "import { Row } from '@/routes/gatherings/-components/Row'"),
    inFile('main.tsx', "import './index.css'\nimport { router } from './router'"),
    inFile('routes/gatherings/index.tsx', "import { rows } from '@/routes/projects/../gatherings/-rows'"),
    inFile('components/Section.tsx', 'const later = import(`./${name}`)'),
    inFile('l10n/testing.tsx', "import en from '../../../server/locales/en.ftl?raw'"),
    { filename: `${client}/playwright/e2e/widgets.ts`, code: "import { test } from './fixtures'" },
  ],
  invalid: [
    fails('components/Section.tsx', "import { StatusBadge } from '@/participation/StatusBadge'", 'higherLevel'),
    fails('participation/StatusBadge.tsx', "import { Route } from '../routes/projects/index'", 'higherLevel'),
    fails('participation/StatusBadge.tsx', "import type { Row } from '@/routes/gatherings/-components/Row'", 'higherLevel'),
    fails('components/Section.tsx', "export { StatusBadge } from '@/participation/StatusBadge'", 'higherLevel'),
    fails('components/Section.tsx', "export * from '@/participation/StatusBadge'", 'higherLevel'),
    fails('components/Section.tsx', "const later = import(\n  '@/participation/StatusBadge'\n)", 'higherLevel'),
    fails('components/Section.tsx', "type Badge = typeof import('@/participation/StatusBadge')", 'higherLevel'),
    fails('components/Section.test.tsx', "vi.mock('@/participation/StatusBadge')", 'higherLevel'),
    fails('components/Section.test.tsx', "vi.doMock('@/participation/StatusBadge', () => ({}))", 'higherLevel'),
    fails('routes/projects/index.tsx', "import { Row } from '@/routes/gatherings/-components/Row'", 'privateFile'),
    fails('routes/projects/index.tsx', "import { rows } from '../gatherings/-rows'", 'privateFile'),
    fails('routes/gatherings/index.tsx', "import { rows } from './$gatheringId/-rows'", 'privateFile'),
    fails('components/Section.tsx', "import { renderApp } from '@/testing/app'", 'onlyTests'),
    fails('widgets/Chart.tsx', 'export const chart = 1', 'noBlock'),
    fails('format.ts', 'export const format = 1', 'noBlock'),
    fails('lib/dataOf.ts', "import type { RouterContext } from '@/router'", 'higherLevel'),
    fails('participation/StatusBadge.tsx', "import { router } from '../router'", 'higherLevel'),
    fails('participation/StatusBadge.tsx', "import { router } from '../router.js'", 'higherLevel'),
    fails('components/Section.tsx', "import { StatusBadge } from '@/components/../participation/StatusBadge'", 'higherLevel'),
    fails('components/Section.tsx', "import { StatusBadge } from '../../src/participation/StatusBadge'", 'higherLevel'),
    fails('routes/projects/index.tsx', "import { rows } from '../../../src/routes/gatherings/-rows'", 'privateFile'),
    fails('components/Section.tsx', "import { renderApp } from '@/../src/testing/app'", 'onlyTests'),
    fails('components/Section.tsx', 'const later = import(`@/participation/StatusBadge`)', 'higherLevel'),
    fails('components/Section.test.tsx', 'vi.mock(`@/participation/StatusBadge`)', 'higherLevel'),
  ],
})
