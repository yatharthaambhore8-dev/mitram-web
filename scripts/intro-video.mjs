// Prepares a finished logo film for the website: npm run intro -- "path/to/final.mp4"
// Writes frontend/public/brand/intro.mp4 (H.264, at most 1920 px wide, no sound, starts playing before it has fully loaded).
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const out = join(dirname(dirname(fileURLToPath(import.meta.url))), 'frontend/public/brand/intro.mp4'), tmp = out.replace('.mp4', '.new.mp4'), src = process.argv[2]
const stop = m => { console.error(m); process.exit(1) }
if (!src || !existsSync(src)) stop('Give the path of the film: npm run intro -- "path/to/final.mp4"')
const works = f => f && spawnSync(f, ['-version']).status === 0
const ff = [process.env.FFMPEG, 'ffmpeg', spawnSync('python', ['-c', 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())'], { encoding: 'utf8' }).stdout?.trim()].find(works)
if (!ff) stop('ffmpeg was not found. Install it, or run "pip install imageio-ffmpeg". You can also copy an H.264 .mp4 straight to frontend/public/brand/intro.mp4.')
const r = spawnSync(ff, ['-loglevel', 'error', '-stats', '-y', '-i', src, '-an', '-vf', "scale='trunc(min(1920,iw)/2)*2':-2:flags=lanczos", '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: 'inherit' })
if (r.status !== 0) { rmSync(tmp, { force: true }); stop('The film could not be converted. The old one is unchanged.') }
renameSync(tmp, out)
const flag = join(dirname(dirname(fileURLToPath(import.meta.url))), 'frontend/src/content/intro.ts'); writeFileSync(flag, readFileSync(flag, 'utf8').replace('FILM: boolean = false', 'FILM: boolean = true')) // play the film instead of the drawn opening
console.log(`Done: frontend/public/brand/intro.mp4, ${(statSync(out).size / 1048576).toFixed(1)} MB. Run "npm run build" if the site is served from the build.`)
