import mongoose from 'mongoose'
const { Schema, model } = mongoose
let pending
export async function connect() {
  if (mongoose.connection.readyState === 1) return
  if (!process.env.MONGODB_URI) throw new Error('Missing MONGODB_URI')
  pending ??= mongoose
    .connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 6000,
      maxPoolSize: 8,
      autoIndex: false,
    })
    .finally(() => {
      pending = null
    })
  await pending
}
const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    version: { type: Number, default: 0 },
  },
  { timestamps: true },
)
const linkSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    alias: { type: String, unique: true, required: true },
    url: { type: String, required: true },
    title: { type: String, default: '' },
    blocked: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    expiresAt: { type: Date, default: null },
    clicks: { type: Number, default: 0 },
    removedAt: { type: Date, default: null },
  },
  { timestamps: true },
)
linkSchema.index({ owner: 1, createdAt: -1 })
linkSchema.index({ createdAt: -1 })
const eventSchema = new Schema({
  link: Schema.Types.ObjectId,
  owner: Schema.Types.ObjectId,
  at: { type: Date, default: Date.now },
  source: String,
  device: String,
})
eventSchema.index({ owner: 1, at: -1 })
eventSchema.index({ link: 1, at: -1 })
eventSchema.index({ at: 1 }, { expireAfterSeconds: 90 * 86400 })
const quotaSchema = new Schema({ _id: String, n: Number, until: { type: Date, expires: 0 } })
export const User = model('User', userSchema),
  Link = model('Link', linkSchema),
  Click = model('Click', eventSchema),
  Quota = model('Quota', quotaSchema)
export async function indexes() {
  await connect()
  await Promise.all([User, Link, Click, Quota].map((m) => m.createIndexes()))
}
