import mongoose from 'mongoose'
import { connect, User } from './db.js'
const [id, role] = process.argv.slice(2)
if (!mongoose.isObjectIdOrHexString(id) || !['admin', 'user'].includes(role))
  throw new Error('Usage: npm run admin -- USER_OBJECT_ID admin|user')
try {
  await connect()
  const u = await User.findByIdAndUpdate(
    id,
    { $set: { role }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  )
  if (!u) throw new Error('Unknown user')
  console.log(u.id, u.role)
} finally {
  await mongoose.disconnect()
}
