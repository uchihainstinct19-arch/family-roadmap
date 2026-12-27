import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { readConfig } from './config.ts'
import { createPool, migrate } from './db.ts'

try {
  const config = readConfig(process.env)
  const pool = createPool(config.databaseUrl)
  const app = createApp({ config, pool, sendCode: async () => {} })
  await migrate(pool)
  const server = serve({ fetch: app.fetch, port: config.port, hostname: '0.0.0.0' }, () => console.log(`Family Roadmap is at ${config.baseUrl}`))
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => server.close(() => pool.end().then(() => process.exit(0))))
  }
} catch (e) {
  console.error(e)
  process.exit(1)
}
