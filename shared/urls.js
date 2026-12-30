// A signed download must never be clipped to fit an input field.
export const maxDestination = 8192
export function withScheme(value) {
  return /^[a-z0-9.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(value) ? 'https://' + value : value
}

// Only convert known video routes. Leave other hosts and ambiguous URLs to Lynvo.
export function youtubeLink(raw) {
  const value = raw.trim()
  if (!value || value.length > maxDestination || /[\s\\\u0000-\u001f\u007f]/.test(value)) return null
  let url
  try {
    url = new URL(withScheme(value))
  } catch {
    return null
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    url.href.length > maxDestination
  )
    return null
  const query = url.searchParams
  let id
  if (url.hostname === 'youtu.be') {
    id = url.pathname.match(/^\/([\w-]{11})\/?$/)?.[1]
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
    if (url.pathname === '/watch' && query.getAll('v').length === 1) {
      id = query.get('v')
      query.delete('v')
    } else {
      id = url.pathname.match(/^\/(?:live|shorts)\/([\w-]{11})\/?$/)?.[1]
    }
  }
  if (!/^[\w-]{11}$/.test(id || '') || query.has('v')) return null
  // Keep playback time, playlists, index, language, fragments and other video options.
  for (const key of ['si', 'feature', 'utm_source', 'utm_medium', 'utm_campaign']) query.delete(key)
  const params = query.toString()
  const short = 'https://youtu.be/' + id + (params ? '?' + params : '') + url.hash
  const originalLength = [...value].length
  if (short.length >= originalLength) return null
  return { short, originalLength, direct: true }
}
