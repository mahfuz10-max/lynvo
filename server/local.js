import { localReplica } from './local-db.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
const dir = resolve('.local')
await mkdir(dir, { recursive: true, mode: 0o700 })
try {
  await writeFile(dir + '/secret', randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 })
} catch (e) {
  if (e.code !== 'EEXIST') throw e
}
const db = await localReplica(dir, 37127)
Object.assign(process.env, {
  MONGODB_URI: db.getUri('lynvo'),
  APP_ORIGIN: process.env.CODEX_PREVIEW_HOST
    ? 'https://' + process.env.CODEX_PREVIEW_HOST
    : 'http://localhost:3000',
  PORT: '3000',
  HOST: process.env.CODEX_PREVIEW_HOST ? '0.0.0.0' : '127.0.0.1',
  JWT_SECRET: await readFile(dir + '/secret', 'utf8'),
})
for (const signal of ['SIGTERM', 'SIGINT'])
  process.on(signal, async () => {
    await db.stop({ doCleanup: false, force: false })
    process.exit(0)
  })
try {
  await import('./start.js')
} catch (e) {
  await db.stop({ doCleanup: false, force: false })
  throw e
}
