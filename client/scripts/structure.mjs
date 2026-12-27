import path from 'node:path'

const sourceFolder = '/client/src/'
const levels = [
  ['routes', 'app', 'main', 'router', 'routeTree.gen'],
  ['access', 'participation', 'planning', 'roster'],
  ['components', 'hooks', 'lib', 'l10n'],
  ['api'],
]
const testing = 'testing'
const mocks = new Set(['mock', 'doMock', 'unmock', 'doUnmock', 'importMock', 'importActual'])
const whiteBox = 'docs/arc42/05-building-block-view.md#white-box-client'

function blockOf(file) {
  const [first, ...below] = file.split('/')
  return below.length > 0 ? first : first.replace(/\.[cm]?[jt]sx?$/, '')
}

function levelOf(file) {
  return levels.findIndex((blocks) => blocks.includes(blockOf(file)))
}

function isTest(file) {
  return blockOf(file) === testing || file.includes('.test.')
}

function ownerOfPrivate(file) {
  const parts = file.split('/')
  const first = parts.findIndex((part) => part.startsWith('-'))
  return first < 0 ? undefined : parts.slice(0, first).join('/')
}

function importedFile(importer, specifier) {
  const fromAlias = specifier.startsWith('@/')
  if (!fromAlias && !specifier.startsWith('.')) return undefined
  const folder = fromAlias ? sourceFolder : path.posix.join(sourceFolder, path.posix.dirname(importer))
  const imported = path.posix.join(folder, fromAlias ? specifier.slice(2) : specifier)
  return imported.startsWith(sourceFolder) ? imported.slice(sourceFolder.length) : undefined
}

function problemOf(importer, specifier) {
  const imported = importedFile(importer, specifier)
  if (imported === undefined) return undefined
  if (blockOf(imported) === testing) return isTest(importer) ? undefined : { messageId: 'onlyTests', data: { imported } }
  if (blockOf(importer) === testing) return undefined
  const from = levelOf(importer)
  const to = levelOf(imported)
  if (from >= 0 && to >= 0 && from > to) return { messageId: 'higherLevel', data: { imported } }
  const owner = ownerOfPrivate(imported)
  const folder = path.posix.dirname(importer)
  if (owner !== undefined && folder !== owner && !folder.startsWith(`${owner}/`)) return { messageId: 'privateFile', data: { imported, owner } }
  return undefined
}

function specifierOf(node) {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked
  return undefined
}

function mockedSpecifier(node) {
  const { callee } = node
  const isMock = callee.type === 'MemberExpression' && callee.property.type === 'Identifier' && mocks.has(callee.property.name)
  return isMock ? node.arguments[0] : undefined
}

const imports = {
  meta: {
    type: 'problem',
    messages: {
      noBlock: `client/src/{{block}} lies in no building block of the client. Move it into a building block, or name a new one in the levels of client/scripts/structure.mjs and in ${whiteBox}.`,
      higherLevel: `client/src/{{imported}} lies on a higher level than this file. Move the shared part down to the level of this file or this file up, see ${whiteBox}.`,
      privateFile: `client/src/{{imported}} is private to client/src/{{owner}}. Move it to a route above both, to the domain module of its context or, when it belongs to no single context, to a shared folder, see ${whiteBox}.`,
      onlyTests: `Only tests use client/src/{{imported}}. Move what production code needs out of client/src/${testing}, see ${whiteBox}.`,
    },
  },
  create(context) {
    const file = path.resolve(context.cwd, context.filename).split(path.sep).join('/')
    const start = file.lastIndexOf(sourceFolder)
    if (start < 0) return {}
    const importer = file.slice(start + sourceFolder.length)
    const check = (node) => {
      const specifier = specifierOf(node)
      const problem = specifier === undefined ? undefined : problemOf(importer, specifier)
      if (problem) context.report({ node, ...problem })
    }
    return {
      Program(node) {
        if (blockOf(importer) !== testing && levelOf(importer) < 0) context.report({ node, messageId: 'noBlock', data: { block: importer.split('/')[0] } })
      },
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.source ?? node.argument?.literal ?? node.argument),
      CallExpression: (node) => check(mockedSpecifier(node)),
    }
  },
}

export default { meta: { name: 'structure' }, rules: { imports } }
