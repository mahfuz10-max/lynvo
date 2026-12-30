import { maxDestination } from '../shared/urls.js'
export function linkStatus(link, now = Date.now()) {
  if (link.removedAt) return 'deleted'
  if (link.expiresAt && +new Date(link.expiresAt) <= now) return 'expired'
  return link.active ? 'active' : 'paused'
}
export function device(ua = '') {
  if (/bot|crawler|spider|preview/i.test(ua)) return 'Bot'
  if (/ipad|tablet/i.test(ua)) return 'Tablet'
  return /mobile|android|iphone/i.test(ua) ? 'Mobile' : 'Desktop'
}
export function validAlias(value) {
  return /^[a-z0-9][a-z0-9_-]{2,39}$/.test(value)
}
// A leading digit keeps generated codes separate from SPA routes such as /create.
export const compactPath = /^\/([0-9][a-z0-9]{5})\/?$/i
export function linkAddress(origin, alias) {
  return origin + (compactPath.test('/' + alias) ? '/' : '/r/') + alias
}
export function normalizeDestination(value, origin, shortOrigin = origin) {
  if (!value || /[\s\\\u0000-\u001f\u007f]/.test(value) || value.length > maxDestination) return null
  try {
    const url = new URL(value)
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !/^https?:\/\//i.test(value) ||
      url.username ||
      url.password ||
      url.href.length > maxDestination
    )
      return null
    if (url.origin === origin || url.origin === shortOrigin) {
      const path = decodeURIComponent(url.pathname)
      if (/^\/(r|api)(\/|$)/i.test(path) || compactPath.test(path)) return null
    }
    return url.href
  } catch {
    return null
  }
}
export function rangeStart(days, now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days + 1))
}
export function series(days, rows, start) {
  const counts = new Map(rows.map((row) => [row._id, row.count]))
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(+start + i * 86400000).toISOString().slice(0, 10)
    return { day, clicks: counts.get(day) || 0 }
  })
}
