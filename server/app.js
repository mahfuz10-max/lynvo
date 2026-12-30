import { maxDestination, withScheme } from '../shared/urls.js'
import express from 'express'
import helmet from 'helmet'
import cookies from 'cookie-parser'
import mongoose from 'mongoose'
import { randomInt, createHmac } from 'node:crypto'
import { z } from 'zod'
import { User, Link, Click, connect, indexes } from './db.js'
import {
  config,
  fail,
  hashPassword,
  matches,
  session,
  account,
  identify,
  signed,
  admin,
  limit,
} from './auth.js'
import {
  compactPath,
  linkAddress,
  device,
  validAlias,
  normalizeDestination,
  linkStatus,
  rangeStart,
  series,
} from './rules.js'

const app = express()
app.disable('x-powered-by')
const api = express.Router()
const email = z.string().trim().email().max(254).toLowerCase()
const name = z.string().trim().min(1).max(70)
const password = z.string().min(10).max(128)
const destination = z
  .string()
  .trim()
  .max(maxDestination, 'Use a URL up to 8,192 characters.')
  .transform((v) => {
    const { origin, shortOrigin } = config()
    return normalizeDestination(withScheme(v), origin, shortOrigin)
  })
  .refine(Boolean, 'Use a valid external HTTP or HTTPS URL.')
const fields = z
  .object({
    url: destination,
    title: z.string().trim().max(100).optional(),
    expiresAt: z
      .string()
      .datetime()
      .refine((t) => Date.parse(t) > Date.now(), 'Choose a future expiry.')
      .nullable()
      .optional(),
  })
  .strict()
const alias = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    validAlias,
    'Use 3–40 letters, numbers, hyphens or underscores. Start with a letter or number.',
  )
const id = z.string().regex(/^[0-9a-f]{24}$/)
let ready
async function database(req, res, next) {
  config()
  await connect()
  ready ??= indexes().catch((e) => {
    ready = undefined
    throw e
  })
  await ready
  next()
}
function noCache(req, res, next) {
  res.set('Cache-Control', 'private, no-store')
  next()
}
app.use(['/api', '/r', compactPath], helmet({ referrerPolicy: { policy: 'no-referrer' } }), noCache)
app.use('/api', api)
api.use(
  (req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method)) {
      if (req.get('origin') !== config().origin) fail(403, 'Unexpected request origin.')
      if (!req.is('application/json')) fail(415, 'Send JSON.')
    }
    next()
  },
  express.json({ limit: '12kb' }),
  (req, res, next) => {
    // Serverless providers may have already consumed the request stream.
    if (!['GET', 'HEAD'].includes(req.method)) {
      const raw = Buffer.isBuffer(req.body) || typeof req.body === 'string'
      if (Buffer.byteLength(raw ? req.body : JSON.stringify(req.body ?? null)) > 12288)
        fail(413, 'Request body too large.')
      if (raw) {
        try {
          req.body = JSON.parse(req.body.toString())
        } catch {
          fail(400, 'Invalid JSON body.')
        }
      }
    }
    next()
  },
  cookies(),
  database,
  identify,
)
api.get('/session', (req, res) => res.json(account(req.user)))
api.post('/register', async (req, res) => {
  await limit(req, 'register', 10, 3600)
  const input = z.object({ name, email, password }).strict().parse(req.body)
  const u = await User.create({ ...input, password: await hashPassword(input.password) })
  session(res, u)
  res.status(201).json(account(u))
})
api.post('/login', async (req, res) => {
  await limit(req, 'login', 20, 900)
  const input = z
    .object({ email, password: z.string().max(128) })
    .strict()
    .parse(req.body)
  const u = await User.findOne({ email: input.email }).select('+password')
  if (!(await matches(input.password, u?.password)) || !u) fail(401, 'Email or password was incorrect.')
  session(res, u)
  res.json(account(u))
})
api.post('/logout', async (req, res) => {
  if (req.user) await User.updateOne({ _id: req.user.id }, { $inc: { version: 1 } })
  session(res, null)
  res.json(null)
})
api.patch('/profile', signed, async (req, res) => {
  await limit(req, 'profile', 15, 900)
  const v = z
    .object({ name, password: password.optional(), current: z.string().max(128).optional() })
    .strict()
    .parse(req.body)
  const u = await User.findById(req.user.id).select('+password')
  if (v.password) {
    if (!v.current || !(await matches(v.current, u.password))) fail(400, 'Check your current password.')
    u.password = await hashPassword(v.password)
    u.version++
  }
  u.name = v.name
  await u.save()
  session(res, u)
  res.json(account(u))
})
function dto(doc) {
  const o = doc.toObject ? doc.toObject() : doc
  return {
    id: String(o._id),
    url: o.url,
    title: o.title,
    alias: o.alias,
    short: linkAddress(config().shortOrigin, o.alias),
    expiresAt: o.expiresAt,
    createdAt: o.createdAt,
    clicks: o.clicks,
    blocked: o.blocked,
    status: o.blocked ? 'blocked' : linkStatus(o),
    active: o.active,
  }
}
// Only the creator's browser can request the newest guest link summary.
const recentCookie = () => (config().secure ? '__Host-lynvo-recent' : 'lynvo-recent')
function recentSignature(id) {
  return createHmac('sha256', config().secret)
    .update('recent:' + id)
    .digest('hex')
}
api.get('/recent', async (req, res) => {
  const [id, signature] = String(req.cookies[recentCookie()] || '').split('.')
  const guestValid = /^[0-9a-f]{24}$/.test(id) && signature === recentSignature(id)
  if (!req.user && !guestValid) return res.json(null)
  const where = req.user
    ? { owner: req.user._id }
    : { _id: id, owner: null, expiresAt: { $gt: new Date() } }
  const doc = await Link.findOne({ ...where, removedAt: null }).sort({ createdAt: -1 })
  res.json(doc ? dto(doc) : null)
})
function generateCode() {
  return (
    randomInt(10).toString() +
    randomInt(36 ** 5)
      .toString(36)
      .padStart(5, '0')
  )
}
api.post('/links', async (req, res) => {
  const { allowLonger, ...input } = fields
    .extend({
      alias: alias.optional(),
      allowLonger: z.boolean().default(false),
    })
    .parse(req.body)
  if (!req.user) {
    if (input.alias || input.expiresAt || input.title) fail(401, 'Sign in to customize links.')
    input.expiresAt = new Date(Date.now() + 86400000)
  }
  // Compare complete, copyable URLs before consuming a quota slot or saving anything.
  const originalLength = [...req.body.url.trim()].length
  const { shortOrigin } = config()
  const linkLength = linkAddress(shortOrigin, input.alias || '000000').length
  if (!allowLonger && linkLength >= originalLength) {
    return res.status(422).json({
      code: 'NOT_SHORTER',
      originalLength,
      linkLength,
      message: 'This link would not be shorter on the current domain.',
    })
  }
  await limit(req, req.user ? 'create' : 'guest', req.user ? 100 : 5, req.user ? 3600 : 86400)
  for (let i = 0; i < 5; i++) {
    try {
      const doc = await Link.create({
        ...input,
        owner: req.user?._id || null,
        alias: input.alias || generateCode(),
      })
      if (!req.user)
        res.cookie(recentCookie(), doc.id + '.' + recentSignature(doc.id), {
          httpOnly: true,
          secure: config().secure,
          sameSite: 'lax',
          path: '/',
          maxAge: 86400000,
        })
      return res.status(201).json({ ...dto(doc), originalLength })
    } catch (e) {
      if (e.code !== 11000 || input.alias) throw e
    }
  }
  fail(503, 'Please retry.')
})
api.use(signed)
const own = (req) => ({ owner: req.user._id, removedAt: null })
const target = (req) => ({ ...own(req), _id: id.parse(req.params.id) })
function found(doc) {
  if (!doc) fail(404, 'Link not found.')
  return doc
}
function listing(isAdmin) {
  return async (req, res) => {
    const { q, status, page, size, sort } = z
      .object({
        sort: z.enum(['newest', 'oldest', 'clicks', 'name']).default('newest'),
        q: z.string().trim().max(100).default(''),
        status: z.enum(['all', 'active', 'expired', 'paused', 'blocked']).default('all'),
        page: z.coerce.number().int().min(1).max(100000).default(1),
        size: z.coerce.number().int().min(1).max(50).default(8),
      })
      .parse(req.query)
    const where = isAdmin ? { removedAt: null } : own(req)
    const now = new Date()
    if (status === 'expired')
      Object.assign(where, { blocked: { $ne: true }, expiresAt: { $ne: null, $lte: now } })
    if (status === 'blocked') where.blocked = true
    if (status === 'paused' || status === 'active')
      Object.assign(where, {
        blocked: { $ne: true },
        active: status === 'active',
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      })
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&'), 'i')
      where.$and = [{ $or: [{ title: regex }, { alias: regex }, { url: regex }] }]
    }
    const order = {
      newest: { createdAt: -1, _id: -1 },
      oldest: { createdAt: 1, _id: 1 },
      clicks: { clicks: -1, _id: -1 },
      name: { alias: 1 },
    }
    const [items, total] = await Promise.all([
      Link.find(where)
        .sort(order[sort])
        .skip((page - 1) * size)
        .limit(size)
        .lean(),
      Link.countDocuments(where),
    ])
    res.json({ items: items.map(dto), total, pages: Math.ceil(total / size) })
  }
}
api.get('/links', listing(false))
api.get('/links/:id', async (req, res) => res.json(dto(found(await Link.findOne(target(req))))))
api.patch('/links/:id', async (req, res) => {
  const changes = fields.partial().extend({ active: z.boolean().optional() }).parse(req.body)
  if (!Object.keys(changes).length) fail(400, 'Choose a change.')
  const updated = await Link.findOneAndUpdate(
    { ...target(req), blocked: { $ne: true } },
    { $set: changes },
    { returnDocument: 'after' },
  )
  res.json(dto(found(updated)))
})
api.delete('/links/:id', async (req, res) => {
  const criteria = target(req)
  await mongoose.connection.transaction(async (session) => {
    const doc = found(
      await Link.findOneAndUpdate(
        criteria,
        {
          $set: {
            removedAt: new Date(),
            active: false,
            owner: null,
            url: '',
            title: '',
            clicks: 0,
            expiresAt: null,
          },
        },
        { session },
      ),
    )
    await Click.deleteMany({ link: doc._id }, { session })
  })
  res.json(null)
})
api.get('/analytics', async (req, res) => {
  const { days, link } = z
    .object({ days: z.coerce.number().int().min(1).max(90).default(7), link: id.optional() })
    .parse(req.query)
  const start = rangeStart(days)
  const filter = own(req)
  if (link) filter._id = found(await Link.findOne({ ...filter, _id: link }))._id
  const match = { owner: req.user._id, at: { $gte: start } }
  if (link) match.link = filter._id
  const group = (key) => [
    { $group: { _id: key, count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 6 },
  ]
  const [[stats], [summary]] = await Promise.all([
    Click.aggregate([
      { $match: match },
      {
        $facet: {
          daily: [
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$at' } },
                count: { $sum: 1 },
              },
            },
          ],
          sources: group('$source'),
          devices: group('$device'),
        },
      },
    ]),
    Link.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          clicks: { $sum: '$clicks' },
          expired: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ['$expiresAt', null] }, { $lte: ['$expiresAt', new Date()] }] },
                1,
                0,
              ],
            },
          },
          active: {
            $sum: {
              $cond: [
                {
                  $and: [
                    '$active',
                    { $or: [{ $eq: ['$expiresAt', null] }, { $gt: ['$expiresAt', new Date()] }] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ])
  res.json({
    total: 0,
    clicks: 0,
    expired: 0,
    active: 0,
    ...summary,
    ...stats,
    daily: series(days, stats.daily, start),
  })
})
api.use('/admin', admin)
api.get('/admin/links', listing(true))
api.get('/admin/stats', async (req, res) => {
  const [users, links, clicks] = await Promise.all([
    User.countDocuments(),
    Link.countDocuments({ removedAt: null }),
    Link.aggregate([{ $group: { _id: null, n: { $sum: '$clicks' } } }]),
  ])
  res.json({ users, links, clicks: clicks[0]?.n || 0 })
})
api.patch('/admin/links/:id', async (req, res) => {
  const { active } = z.object({ active: z.boolean() }).strict().parse(req.body)
  res.json(
    dto(
      found(
        await Link.findOneAndUpdate(
          { _id: id.parse(req.params.id), removedAt: null },
          { blocked: !active, active },
          { returnDocument: 'after' },
        ),
      ),
    ),
  )
})
api.use((req, res) => fail(404, 'Unknown endpoint.'))
app.get(['/r/:alias', compactPath], database, async (req, res) => {
  const code = (req.params.alias ?? req.params[0]).toLowerCase()
  if (!validAlias(code)) return res.redirect(302, '/invalid')
  const criteria = {
    alias: code,
    removedAt: null,
    active: true,
    blocked: { $ne: true },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  }
  if (req.method === 'HEAD') return res.sendStatus((await Link.exists(criteria)) ? 200 : 404)
  let source = 'Direct'
  try {
    source = new URL(req.get('referer')).hostname.slice(0, 253) || 'Direct'
  } catch {}
  const url = await mongoose.connection.transaction(async (session) => {
    const doc = await Link.findOneAndUpdate(
      criteria,
      { $inc: { clicks: 1 } },
      { session, timestamps: false },
    )
    if (!doc) return null
    if (doc.owner)
      await Click.create(
        [{ owner: doc.owner, link: doc._id, source, device: device(req.get('user-agent')) }],
        { session },
      )
    return doc.url
  })
  if (!url) {
    const doc = await Link.findOne({ alias: code }).select('expiresAt removedAt')
    return res.redirect(302, doc && linkStatus(doc) === 'expired' ? '/expired' : '/invalid')
  }
  res.redirect(302, url)
})
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  if (err instanceof z.ZodError) return res.status(400).json({ message: err.issues[0].message })
  if (err.code === 11000)
    return res.status(409).json({ message: 'That alias or email is already in use.' })
  if (err.http) return res.status(err.http).json({ message: err.message })
  if ([400, 413].includes(err.status))
    return res.status(err.status).json({ message: 'Invalid request body.' })
  console.error('Request failed', err.name, err.code)
  res.status(503).json({ message: 'Service unavailable. Please try again shortly.' })
})
export default app
