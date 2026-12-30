import mongoose from 'mongoose'
import { indexes } from './db.js'
try {
  await indexes()
  console.log('Lynvo indexes ready')
} finally {
  await mongoose.disconnect()
}
