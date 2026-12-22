// Database, API (http://localhost:8000) and website (http://localhost:5173) in one terminal.
// "npm run dev" is for changing the code. "npm start" (--built) first makes the small, fast version that visitors get: use it to show the site.
import { join } from 'node:path'
import { startDb } from './db.mjs'
import { api, must, needSetup, py, start, web } from './run.mjs'

needSetup()
const built = process.argv.includes('--built'); if (built) must('npm', ['run', 'build'], web)
const pg = await startDb()
must(py, ['-m', 'alembic', 'upgrade', 'head'], api)
const kids = [start(py, ['-m', 'uvicorn', 'app.main:app', '--port', '8000', '--reload', '--reload-dir', 'app', '--timeout-graceful-shutdown', '2'], api), start(process.execPath, [join(web, 'node_modules', 'vite', 'bin', 'vite.js'), ...(built ? ['preview'] : []), ...(process.argv.includes('--host') ? ['--host'] : [])], web)]
let off = false
const stop = async () => { if (off) return; off = true; kids.forEach(k => k.kill()); await pg?.stop().catch(() => {}); process.exit() }
kids.forEach(k => k.on('exit', stop)); process.on('SIGINT', stop); process.on('SIGTERM', stop)
