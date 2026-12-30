import jwt from 'jsonwebtoken'
import { promisify } from 'node:util'
import { randomBytes, createHmac, scrypt, timingSafeEqual } from 'node:crypto'
import { User, Quota } from './db.js'
const derive = promisify(scrypt)
const opts = { N: 65536, r: 8, p: 2, maxmem: 96 * 1024 * 1024 }
export function fail(status, message) {
  throw Object.assign(new Error(message), { http: status })
}
export function config() {
  const origin = process.env.APP_ORIGIN,
    secret = process.env.JWT_SECRET
  if (!origin || new URL(origin).origin !== origin || !secret || secret.length < 32)
    throw new Error('Check APP_ORIGIN and JWT_SECRET')
  const secure = origin.startsWith('https://')
  if (
    !secure &&
    (process.env.NODE_ENV === 'production' ||
      !origin.startsWith('http://') ||
      !['localhost', '127.0.0.1'].includes(new URL(origin).hostname))
  )
    throw new Error('HTTPS required')
  const shortOrigin = process.env.SHORT_ORIGIN || origin
  if (
    shortOrigin !== origin &&
    (!shortOrigin.startsWith('https://') || new URL(shortOrigin).origin !== shortOrigin)
  )
    throw new Error('SHORT_ORIGIN must be an HTTPS origin without a trailing slash')
  return { origin, shortOrigin, secret, secure }
}
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  return salt + ':' + (await derive(password, salt, 64, opts)).toString('hex')
}
export async function matches(password, encoded) {
  const [salt, key] = encoded?.split(':') || ['0'.repeat(32), '0'.repeat(128)]
  return timingSafeEqual(await derive(password, salt, 64, opts), Buffer.from(key, 'hex'))
}
const cookie = () => (config().secure ? '__Host-lynvo' : 'lynvo')
const options = () => ({ path: '/', secure: config().secure, httpOnly: true, sameSite: 'lax' })
export function session(res, user) {
  if (!user) return res.clearCookie(cookie(), options())
  const token = jwt.sign({ v: user.version }, config().secret, {
    subject: user.id,
    issuer: 'lynvo',
    audience: 'web',
    expiresIn: '7d',
    algorithm: 'HS256',
  })
  res.cookie(cookie(), token, { ...options(), maxAge: 604800000 })
}
export function account(u) {
  return u ? { id: u.id, email: u.email, name: u.name, role: u.role } : null
}
export async function identify(req, res, next) {
  const token = req.cookies[cookie()]
  if (token) {
    let claims
    try {
      claims = jwt.verify(token, config().secret, {
        algorithms: ['HS256'],
        issuer: 'lynvo',
        audience: 'web',
      })
    } catch {
      session(res, null)
    }
    if (claims) {
      req.user = await User.findOne({ _id: claims.sub, version: claims.v })
      if (!req.user) session(res, null)
    }
  }
  next()
}
export function signed(req, res, next) {
  if (!req.user) fail(401, 'Please sign in to continue.')
  next()
}
export function admin(req, res, next) {
  if (req.user.role !== 'admin') fail(403, 'Administrator access required.')
  next()
}
export async function limit(req, group, max, seconds) {
  const addr = process.env.VERCEL
    ? req.get('x-vercel-forwarded-for')
    : process.env.NETLIFY
      ? req.get('x-nf-client-connection-ip')
      : req.ip
  const key = group + ':' + (group === 'create' && req.user ? req.user.id : addr || 'unknown')
  const slot = Math.floor(Date.now() / (seconds * 1000))
  const id = createHmac('sha256', config().secret)
    .update(key + ':' + slot)
    .digest('hex')
  const q = await Quota.findOneAndUpdate(
    { _id: id },
    { $inc: { n: 1 }, $setOnInsert: { until: new Date((slot + 1) * seconds * 1000) } },
    { upsert: true, returnDocument: 'after' },
  )
  if (q.n > max)
    fail(
      429,
      group === 'guest'
        ? 'Guest limit reached. Sign in to create more links.'
        : 'Too many requests. Try again later.',
    )
}
