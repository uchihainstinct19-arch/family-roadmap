import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { createHub } from '../live.ts'
import { createPool } from '../db.ts'
import { createApp } from '../app.ts'
import { createAuth } from '../auth.ts'
import { readConfig } from '../config.ts'
import { testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t?.close())

test('health is good while the database answers', async () => {
  const r = await t.app.request('/health')
  assert.equal(r.status, 200)
  assert.deepEqual(await r.json(), { ok: true })
})

test('health is bad when the database does not answer', async () => {
  const config = readConfig({ DATABASE_URL: 'postgres://x:x@127.0.0.1:1/x', BETTER_AUTH_SECRET: 's'.repeat(32), BETTER_AUTH_URL: 'http://localhost:3300' })
  const pool = createPool(config.databaseUrl)
  const hub = createHub()
  const app = createApp({ config, pool, auth: createAuth(config, pool, async () => {}, hub), hub })
  assert.equal((await app.request('/health')).status, 503)
  await pool.end()
})

test('unknown API addresses answer in JSON', async () => {
  const r = await t.app.request('/api/nothing')
  assert.equal(r.status, 404)
  assert.deepEqual(await r.json(), { error: 'not_found' })
})
