import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import request from 'supertest'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import app from '../server/app.js'
import { User, Link, Click } from '../server/db.js'
let db
const origin = 'http://localhost:3000'
const account = request.agent(app),
  other = request.agent(app)
const url = 'https://example.org/page?source=lynvo'
const password = 'example-password-01'
const post = (client, path, data) =>
  client
    .post('/api/' + path)
    .set('Origin', origin)
    .send(data)
before(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  Object.assign(process.env, {
    APP_ORIGIN: origin,
    MONGODB_URI: db.getUri('lynvo_test'),
    JWT_SECRET: randomBytes(40).toString('hex'),
  })
})
after(async () => {
  await mongoose.disconnect()
  await db?.stop()
})
test('auth, ownership, link lifecycle, reporting and admin moderation', async () => {
  const a = { name: 'Taylor', email: 't@example.org', password }
  await account.post('/api/register').set('Origin', 'https://outside.example').send(a).expect(403)
  await post(account, 'register', { ...a, role: 'admin' }).expect(400)
  const signup = await post(account, 'register', a).expect(201)
  assert.match(signup.headers['set-cookie'][0], /HttpOnly/)
  assert.equal(signup.body.role, 'user')
  await post(other, 'register', { ...a, email: 'other@example.org' }).expect(201)
  await account.get('/api/admin/stats').expect(403)
  await post(account, 'links', { url: 'javascript:alert(1)' }).expect(400)
  const { body: link } = await post(account, 'links', { url, alias: 'Studio', title: 'Launch' }).expect(
    201,
  )
  assert.equal(link.short, origin + '/r/studio')
  await post(account, 'links', { url, alias: 'studio' }).expect(409)
  const path = '/api/links/' + link.id
  await other.get(path).expect(404)
  await other.patch(path).set('Origin', origin).send({ url }).expect(404)
  await other.delete(path).set('Origin', origin).send({}).expect(404)
  await other.get('/api/analytics?link=' + link.id).expect(404)
  await request(app).head('/r/studio').expect(200)
  await request(app)
    .get('/r/studio')
    .set('Referer', 'https://ref.example/page')
    .expect(302)
    .expect('Location', url)
  const report = await account.get('/api/analytics?days=7&link=' + link.id).expect(200)
  assert.equal(report.body.daily.at(-1).clicks, 1)
  assert.equal(report.body.sources[0]._id, 'ref.example')
  assert.equal(report.body.clicks, 1)
  await account.patch(path).set('Origin', origin).send({ active: false }).expect(200)
  await request(app).get('/r/studio').expect('Location', '/invalid')
  const list = await account.get('/api/links?status=paused&q=launch&page=1&size=1').expect(200)
  assert.equal(list.body.total, 1)
  await account
    .patch(path)
    .set('Origin', origin)
    .send({ active: true, url: 'https://example.net/' })
    .expect(200)
  await request(app).get('/r/studio').expect('Location', 'https://example.net/')
  await User.updateOne({ email: 'other@example.org' }, { $set: { role: 'admin' } })
  await other.get('/api/admin/stats').expect(200)
  await other
    .patch('/api/admin/links/' + link.id)
    .set('Origin', origin)
    .send({ active: false })
    .expect(200)
  await account.patch(path).set('Origin', origin).send({ active: true }).expect(404)
  await other
    .patch('/api/admin/links/' + link.id)
    .set('Origin', origin)
    .send({ active: true })
    .expect(200)
  await Link.updateOne({ _id: link.id }, { $set: { expiresAt: new Date(1) } })
  await request(app).get('/r/studio').expect('Location', '/expired')
  await account.delete(path).set('Origin', origin).send({}).expect(200)
  assert.equal(await Click.countDocuments({ link: link.id }), 0)
  await request(app).get('/r/studio').expect('Location', '/invalid')
  await post(account, 'logout', {}).expect(200)
  await account.get('/api/links').expect(401)
  await post(account, 'login', { email: a.email, password }).expect(200)
  await account.get('/api/links').expect(200)
})
test('guest creation expires and is capped', async () => {
  const visitor = request.agent(app)
  await post(visitor, 'links', { url: 'https://example.org/' }).expect(422)
  await post(visitor, 'links', { url, alias: 'guest' }).expect(401)
  for (let i = 0; i < 5; i++) {
    const r = await post(visitor, 'links', { url }).expect(201)
    assert.equal((await visitor.get('/api/recent')).body.id, r.body.id)
    assert.equal((await request(app).get('/api/recent')).body, null)
    assert.ok(Date.parse(r.body.expiresAt) > Date.now() + 86000000)
  }
  await post(request(app), 'links', { url }).expect(429)
})
test('sort, pagination, status totals and scoped click history', async () => {
  const client = request.agent(app)
  await post(client, 'register', { name: 'Alex', email: 'scope@example.org', password }).expect(201)
  const ids = {}
  for (const alias of ['zoe', 'nick', 'apple']) {
    const { body } = await post(client, 'links', { url, alias }).expect(201)
    ids[alias] = body.id
  }
  await Link.updateOne({ _id: ids.nick }, { expiresAt: new Date(1) })
  const sorted = await client.get('/api/links?sort=name&page=2&size=2').expect(200)
  assert.equal(sorted.body.pages, 2)
  assert.equal(sorted.body.items[0].alias, 'zoe')
  await Promise.all(Array.from({ length: 4 }, () => request(app).get('/r/apple').expect(302)))
  const top = await client.get('/api/links?sort=clicks&size=1').expect(200)
  assert.equal(top.body.items[0].clicks, 4)
  const { body } = await client.get('/api/analytics').expect(200)
  assert.deepEqual([body.total, body.active, body.expired, body.clicks], [3, 2, 1, 4])
  await client
    .patch('/api/profile')
    .set('Origin', origin)
    .send({ name: 'Alex M', current: password, password: 'changed-password-02' })
    .expect(200)
  await client
    .get('/api/session')
    .expect(200)
    .expect((res) => assert.equal(res.body.name, 'Alex M'))
  await post(client, 'logout', {}).expect(200)
  await post(client, 'login', { email: 'scope@example.org', password }).expect(401)
  await post(client, 'login', { email: 'scope@example.org', password: 'changed-password-02' }).expect(
    200,
  )
})
test('Vercel and Netlify adapters preserve cookies, paths, queries and redirects', async () => {
  const { default: vercel } = await import('../api/lynvo.js')
  const { default: netlify } = await import('../netlify/functions/lynvo.mjs')
  const client = request.agent(vercel)
  await client
    .post('/api/lynvo?_lynvo=api/login')
    .set('Origin', origin)
    .send({ email: 't@example.org', password })
    .expect(200)
  await client.get('/api/lynvo?_lynvo=api/links&size=1').expect(200)
  await client.get('/api/lynvo?_lynvo=r/apple').expect(302).expect('Location', url)
  const run = (path, options) => netlify(new Request(origin + path, options), { requestId: 'local' })
  const auth = await run('/api/login', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ email: 't@example.org', password }),
  })
  assert.equal(auth.status, 200)
  const cookie = auth.headers.get('set-cookie').split(';')[0]
  assert.match(cookie, /^lynvo=/)
  const links = await run('/api/links?size=1', { headers: { cookie } })
  assert.equal(links.status, 200)
  const redirect = await run('/r/apple')
  assert.equal(redirect.status, 302)
  assert.equal(redirect.headers.get('location'), url)
})

test('compact paths, shorter-only creation, legacy redirects and the configured short origin', async () => {
  const c = request.agent(app)
  await post(c, 'register', { name: 'Test', email: 'lengths@example.org', password }).expect(201)
  const size = origin.length + 7
  const base = 'https://example.org/'
  const input = (n) => base + 'a'.repeat(n - base.length)
  for (const n of [size - 1, size]) {
    const result = await post(c, 'links', { url: input(n) }).expect(422)
    assert.equal(result.body.code, 'NOT_SHORTER')
    assert.equal(result.body.linkLength, size)
    assert.equal(result.body.originalLength, n)
  }
  assert.equal((await c.get('/api/links')).body.total, 0)
  const long = input(size + 1)
  const { body: link } = await post(c, 'links', { url: long }).expect(201)
  assert.equal(link.short.length, long.length - 1)
  assert.match(link.alias, /^[0-9][a-z0-9]{5}$/)
  const path = new URL(link.short).pathname
  assert.equal(path, '/' + link.alias)
  await request(app).head(path).expect(200)
  await request(app)
    .get(path)
    .expect(302)
    .expect('Location', long)
    .expect('Cache-Control', 'private, no-store')
  await request(app)
    .get('/r/' + link.alias)
    .expect(302)
    .expect('Location', long)
  assert.equal((await c.get('/api/links/' + link.id)).body.clicks, 2)
  await post(c, 'links', { url: link.short }).expect(400)
  const { default: vercel } = await import('../api/lynvo.js')
  const { default: netlify } = await import('../netlify/functions/lynvo.mjs')
  await request(vercel)
    .get('/api/lynvo?_lynvo=' + link.alias)
    .expect(302)
    .expect('Location', long)
  assert.equal(
    (await netlify(new Request(link.short), { requestId: 'compact' })).headers.get('location'),
    long,
  )
  await c
    .patch('/api/links/' + link.id)
    .set('Origin', origin)
    .send({ active: false })
    .expect(200)
  await request(app).get(path).expect('Location', '/invalid')
  const redirect = await post(c, 'links', { url: base, allowLonger: true }).expect(201)
  assert.ok(redirect.body.short.length > base.length)
  process.env.SHORT_ORIGIN = 'https://' + 'x'.repeat(55) + '.test'
  try {
    const preview = await post(c, 'links', { url: input(120) }).expect(201)
    assert.equal(preview.body.short.length, 75)
    await request(app)
      .get(new URL(preview.body.short).pathname)
      .expect(302)
      .expect('Location', input(120))
    await post(c, 'links', { url: input(75) }).expect(422)
    process.env.SHORT_ORIGIN = 'https://go.test'
    const { body } = await post(c, 'links', { url: input(23) }).expect(201)
    assert.equal(body.short, 'https://go.test/' + body.alias)
    assert.equal(body.short.length, 22)
    await post(c, 'links', { url: body.short }).expect(400)
    await request(app)
      .get('/' + body.alias)
      .expect('Location', input(23))
  } finally {
    delete process.env.SHORT_ORIGIN
  }
})

test('portal and signed download destinations survive compact redirects without truncation', async () => {
  const client = request.agent(app)
  await post(client, 'register', { name: 'Portal', email: 'portal@example.org', password }).expect(201)
  const portal =
    'https://portal.example.org/services/records/2026?return=%2Fdashboard%3Fa%3D1%26b%3D2&role=user&role=guest#page=4'
  const prefix = 'https://cdn.example.org/download/new%20folder/file.zip?token='
  const suffix = '%2Babc%3D%3D&signature=1+2%2F3&expires=1893456000'
  const download = prefix + 'x'.repeat(8192 - prefix.length - suffix.length) + suffix
  for (const destination of [portal, download]) {
    const { body } = await post(client, 'links', { url: destination }).expect(201)
    assert.equal(body.url, destination)
    assert.ok(body.short.length < destination.length)
    await request(app).get(new URL(body.short).pathname).expect(302).expect('Location', destination)
  }
  await post(client, 'links', { url: download + 'x' }).expect(400)
})
