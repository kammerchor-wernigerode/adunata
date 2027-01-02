import path from 'node:path'

/** The file of the session of the organizer that session.setup.ts stores. */
export const session = path.resolve(import.meta.dirname, '../../test-results/session.json')
