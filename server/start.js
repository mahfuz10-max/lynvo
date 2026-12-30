import app from './app.js'
import express from 'express'
import { indexes } from './db.js'
import { config } from './auth.js'
import { resolve } from 'node:path'
config()
await indexes()
if (process.argv.includes('--dev')) {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' })
  app.use(vite.middlewares)
} else {
  app.use(express.static('dist'))
  app.get('/{*path}', (req, res) => res.sendFile(resolve('dist/index.html')))
}
app.listen(Number(process.env.PORT || 3000), process.env.HOST || '127.0.0.1', () =>
  console.log('Lynvo listening at ' + config().origin),
)
