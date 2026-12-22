// API tests against a separate test database, then the typed frontend build
import { startDb } from './db.mjs'
import { api, must, needSetup, py, web } from './run.mjs'

needSetup()
const pg = await startDb()
must(py, ['-m', 'pytest', '-q', 'tests'], api)
await pg?.stop()
must('npm', ['run', 'build'], web)
process.exit(0)
