// Local PostgreSQL without Docker or an installer. The data lives outside the project folder,
// because file-sync tools such as OneDrive corrupt live database files.
import EmbeddedPostgres from 'embedded-postgres'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import net from 'node:net'

export const PORT = 54329
const dir = process.env.MITRAM_PGDATA || join(process.env.LOCALAPPDATA || join(homedir(), '.local', 'share'), 'mitram', 'pgdata')
const up = () => new Promise(r => { const s = net.connect(PORT, '127.0.0.1', () => { s.destroy(); r(true) }); s.on('error', () => r(false)) })

export async function startDb() {
  if (process.env.DATABASE_URL) return null // an external database, for example Supabase
  if (await up()) return null
  const pg = new EmbeddedPostgres({
    databaseDir: dir, user: 'postgres', password: 'postgres', port: PORT, persistent: true, onLog: () => {}, onError: () => {},
    initdbFlags: ['--encoding=UTF8', '--locale=C'], postgresFlags: ['-h', '127.0.0.1'],
  })
  if (!existsSync(join(dir, 'PG_VERSION'))) await pg.initialise()
  await pg.start()
  const c = pg.getPgClient()
  await c.connect()
  for (const n of ['mitram', 'mitram_test']) {
    if (!(await c.query('select 1 from pg_database where datname=$1', [n])).rowCount) await c.query(`create database ${n}`)
  }
  await c.end()
  return pg
}

if (process.argv[1]?.endsWith('db.mjs')) {
  const pg = await startDb()
  console.log(`PostgreSQL ready on 127.0.0.1:${PORT} (data: ${dir})`)
  if (pg) { process.on('SIGINT', async () => { await pg.stop(); process.exit() }); setInterval(() => {}, 1e6) }
}
