import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { createAuth, migrateAuth } from './auth.ts'
import { readConfig } from './config.ts'
import { createPool, migrate } from './db.ts'
import { createHub } from './live.ts'
import { createSender } from './mail.ts'

try {
  const config = readConfig(process.env)
  const pool = createPool(config.databaseUrl)
  const hub = createHub()
  const auth = createAuth(config, pool, createSender(config), hub)
  await migrate(pool, () => migrateAuth(auth))
  const app = createApp({ config, pool, auth, hub })
  const server = serve({ fetch: app.fetch, port: config.port, hostname: '0.0.0.0' }, () => console.log(`Family Roadmap is at ${config.baseUrl}`))
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      server.close(() => pool.end().then(() => process.exit(0)))
      hub.closeAll()
      // Browsers keep finished connections open for a while, and the server would wait for them.
      setInterval(() => { if ('closeIdleConnections' in server) server.closeIdleConnections() }, 100)
    })
  }
} catch (e) {
  console.error(e)
  process.exit(1)
}
