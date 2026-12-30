import app from '../server/app.js'
export default function handler(req, res) {
  const u = new URL(req.url, 'http://localhost')
  // Vercel passes the original request URL. Recover the path if only the rewrite target is available.
  if (['/api', '/api/lynvo', '/api/lynvo.js'].includes(u.pathname)) {
    const path = u.searchParams.get('_lynvo') || 'api'
    u.searchParams.delete('_lynvo')
    req.url = '/' + path + '?' + u.searchParams
  }
  return app(req, res)
}
