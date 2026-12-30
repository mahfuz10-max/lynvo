import { MongoMemoryReplSet } from 'mongodb-memory-server'

// MongoDB stores member addresses on disk. Never switch ports on a restart.
class PersistentReplica extends MongoMemoryReplSet {
  getInstanceOpts(...args) {
    return { ...super.getInstanceOpts(...args), portGeneration: false }
  }
}

export async function localReplica(dbPath, port) {
  const db = new PersistentReplica({
    instanceOpts: [{ dbPath, port }],
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  })
  await db.start()
  return db
}
