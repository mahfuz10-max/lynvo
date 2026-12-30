import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validAlias,
  linkStatus,
  device,
  rangeStart,
  series,
  normalizeDestination,
} from '../server/rules.js'
test('alias syntax and length', () => {
  for (const s of ['go1', 'start-here', 'go_123', 'a'.repeat(40)]) assert.equal(validAlias(s), true)
  for (const s of ['', 'ab', 'a'.repeat(41), '_go', 'a/b', 'a.b', 'a b'])
    assert.equal(validAlias(s), false)
})
test('expired and deleted links take precedence over paused links', () => {
  assert.equal(linkStatus({ active: true }), 'active')
  assert.equal(linkStatus({ active: false }), 'paused')
  assert.equal(linkStatus({ active: true, expiresAt: new Date(100) }, 100), 'expired')
  assert.equal(linkStatus({ active: false, expiresAt: new Date(100) }, 120), 'expired')
  assert.equal(linkStatus({ removedAt: new Date(50), expiresAt: new Date(100) }, 120), 'deleted')
})
test('device grouping', () => {
  assert.equal(device('Android Mobile'), 'Mobile')
  assert.equal(device('iPad'), 'Tablet')
  assert.equal(device('Googlebot Mobile'), 'Bot')
  assert.equal(device('Mozilla Firefox'), 'Desktop')
})
test('UTC time series spans year boundary and includes missing days', () => {
  const start = rangeStart(3, new Date('2026-01-02T20:30:00Z'))
  assert.equal(start.toISOString(), '2025-12-31T00:00:00.000Z')
  const result = series(3, [{ _id: '2026-01-01', count: 12 }], start)
  assert.deepEqual(
    result.map((r) => r.clicks),
    [0, 12, 0],
  )
  assert.equal(result[2].day, '2026-01-02')
})
test('only safe destination schemes and no direct redirect loops', () => {
  const origin = 'https://lynvo.example'
  for (const value of [
    'javascript:alert(1)',
    'file:///etc',
    'https://a:b@example.com',
    'https://bad host',
    'https://lynvo.example/r/abc',
    'https://lynvo.example/api/session',
  ])
    assert.equal(normalizeDestination(value, origin), null)
  assert.equal(normalizeDestination('https://example.com?a=1', origin), 'https://example.com/?a=1')
})

test('YouTube video links retain playback context and ignore unrelated hosts', async () => {
  const { youtubeLink } = await import('../shared/urls.js')
  const id = 'aB_3d-Ef901'
  const short = 'https://youtu.be/' + id
  assert.equal(
    youtubeLink('www.youtube.com/watch?feature=shared&v=' + id + '&t=80&list=PL123&index=3#info').short,
    short + '?t=80&list=PL123&index=3#info',
  )
  for (const url of [
    'https://m.youtube.com/shorts/' + id,
    'https://www.youtube.com/live/' + id,
    short + '?si=abc',
  ]) {
    assert.equal(youtubeLink(url).short, short)
  }
  for (const url of [
    short,
    'https://www.youtube.com.attacker.test/watch?v=' + id,
    'https://youtube.com/watch?v=bad',
    'https://youtube.com/watch?v=' + id + '&v=' + id,
    'https://username@youtube.com/watch?v=' + id,
    'https://example.org/download?si=abc',
  ]) {
    assert.equal(youtubeLink(url), null)
  }
})
