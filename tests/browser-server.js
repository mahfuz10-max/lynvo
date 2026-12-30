import { randomBytes } from 'node:crypto'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
Object.assign(process.env, {
  PORT: '3419',
  APP_ORIGIN: 'http://127.0.0.1:3419',
  JWT_SECRET: randomBytes(40).toString('hex'),
  MONGODB_URI: db.getUri('lynvo_browser'),
})
process.on('SIGTERM', async () => {
  await db.stop()
  process.exit(0)
})
await import('../server/start.js')
