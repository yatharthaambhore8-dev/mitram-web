// Installs everything, creates the database tables and loads the demo family
import { existsSync } from 'node:fs'
import { startDb } from './db.mjs'
import { api, must, py, web, win } from './run.mjs'

if (!process.argv.includes('--seed-only')) {
  if (!existsSync(py)) must(process.env.PYTHON || (win ? 'python' : 'python3'), ['-m', 'venv', '.venv'], api)
  must(py, ['-m', 'ensurepip', '--upgrade'], api)
  must(py, ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', '-r', 'requirements.txt'], api)
  must('npm', ['install'], web)
}
const pg = await startDb()
must(py, ['-m', 'alembic', 'upgrade', 'head'], api)
must(py, ['seed.py'], api)
await pg?.stop()
console.log('\nReady. Start with: npm run dev')
process.exit(0)
