// Shared helpers for the local scripts
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = dirname(dirname(fileURLToPath(import.meta.url))), api = join(root, 'backend'), web = join(root, 'frontend'), win = process.platform === 'win32'
export const py = join(api, '.venv', win ? 'Scripts' : 'bin', win ? 'python.exe' : 'python')
export function must(cmd, args, cwd, env = {}) { const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env }, shell: win && cmd === 'npm' }); if (r.status) { console.error(`\nFailed: ${cmd} ${args.join(' ')}`); process.exit(r.status ?? 1) } if (r.error) { console.error(r.error.message); process.exit(1) } }
export const start = (cmd, args, cwd) => spawn(cmd, args, { cwd, stdio: 'inherit', env: process.env })
export function needSetup() { if (!existsSync(py) || !existsSync(join(web, 'node_modules'))) { console.error('Run "npm run setup" first.'); process.exit(1) } }
