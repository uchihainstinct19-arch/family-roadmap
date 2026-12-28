import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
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

test('the built files come from the CDN once there is one', async () => {
  const from = async (env: NodeJS.ProcessEnv, path: string) => {
    const config = readConfig({ DATABASE_URL: 'postgres://x:x@127.0.0.1:1/x', BETTER_AUTH_SECRET: 's'.repeat(32), BETTER_AUTH_URL: 'http://localhost:3300', ...env })
    const pool = createPool(config.databaseUrl), hub = createHub()
    const r = await createApp({ config, pool, auth: createAuth(config, pool, async () => {}, hub), hub }).request(path)
    await pool.end()
    return { status: r.status, headers: r.headers, body: await r.text() }
  }
  const cdn = { CDN_URL: 'https://cdn.example' }, rule = (h: Headers, name: string) => h.get('content-security-policy')!.split('; ').find(r => r.startsWith(name))
  for (const path of ['/', '/index.html', '/gallery', '/f/abcdefghjk']) {
    const { headers, body } = await from(cdn, path)
    assert.match(headers.get('content-type')!, /text\/html/, path)
    assert.equal(headers.get('cache-control'), 'no-cache', path)
    assert.match(body, /src="https:\/\/cdn\.example\/assets\/index-/, path)
    assert.match(body, /href="https:\/\/cdn\.example\/assets\/index-/, path)
    assert.doesNotMatch(body, /"\/assets\//, path)
    for (const name of ['script-src', 'style-src', 'font-src']) assert.equal(rule(headers, name), `${name} 'self' https://cdn.example`)
    assert.equal(rule(headers, 'default-src'), "default-src 'self'")
  }
  const plain = await from({}, '/'), file = plain.body.match(/\/assets\/index-[^"]+\.js/)![0]
  assert.doesNotMatch(plain.body + plain.headers.get('content-security-policy'), /cdn\.example/)
  const js = await from(cdn, file)
  assert.equal(js.headers.get('access-control-allow-origin'), '*')
  assert.match(js.headers.get('cache-control')!, /immutable/)
  // A CDN that asks during an update must not keep the answer that a file is missing.
  const gone = await from(cdn, '/assets/index-gone.js')
  assert.deepEqual([gone.status, gone.headers.get('cache-control')], [404, 'no-store'])
  assert.equal((await from(cdn, '/health')).headers.get('access-control-allow-origin'), null)
})

test('scripts and styles travel compressed, fonts and family data as they are', async () => {
  const get = (path: string, encoding = 'gzip, deflate, br') => t.app.request(path, { headers: { 'accept-encoding': encoding } })
  const page = await (await get('/')).text(), css = page.match(/\/assets\/index-[^"]+\.css/)![0]
  for (const path of [page.match(/\/assets\/index-[^"]+\.js/)![0], css]) {
    const small = await get(path), plain = await get(path, 'identity')
    assert.equal(small.headers.get('content-encoding'), 'gzip', path)
    assert.equal(plain.headers.get('content-encoding'), null, path)
    // Without this a shared cache could hand the compressed file to someone who cannot read it.
    for (const r of [small, plain]) assert.match(r.headers.get('vary')!, /accept-encoding/i, path)
    assert.match(small.headers.get('cache-control')!, /immutable/, path)
    const sent = Buffer.from(await small.arrayBuffer()), whole = Buffer.from(await plain.arrayBuffer())
    assert.ok(sent.length < whole.length / 2, `${path}: ${sent.length} of ${whole.length}`)
    assert.ok(gunzipSync(sent).equals(whole), path)
  }
  const font = (await (await get(css, 'identity')).text()).match(/\/assets\/[^)"']+\.woff2/)![0]
  for (const path of [font, '/api/gallery']) {
    const r = await get(path)
    assert.equal(r.status, 200, path)
    assert.equal(r.headers.get('content-encoding'), null, path)
  }
})
