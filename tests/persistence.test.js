import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { localReplica } from '../server/local-db.js'
import mongoose from 'mongoose'
import { Link } from '../server/db.js'

test('local links survive stopping and reopening the replica set', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'lynvo-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  for (const first of [true, false]) {
    const db = await localReplica(dir, 37129)
    try {
      await mongoose.connect(db.getUri('persist'))
      if (first) await Link.create({ alias: 'reopen', url: 'https://example.org' })
      else assert.equal((await Link.findOne({ alias: 'reopen' })).url, 'https://example.org')
    } finally {
      await mongoose.disconnect()
      await db.stop({ doCleanup: false, force: false })
    }
  }
})
