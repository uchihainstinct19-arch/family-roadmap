import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { client, testApp, type TestApp } from './helpers.ts'

const ADMIN = { email: 'admin@example.com', password: 'a-long-test-password' }
let t: TestApp
before(async () => { t = await testApp({ ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password }) })
after(() => t?.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from insight'))

/** A browser of its own: the counting tells browsers apart by what they call themselves. */
const visit = (agent: string, body: object, cookie = '') =>
  t.app.request('/api/visit', { method: 'POST', body: JSON.stringify(body), headers: { origin: 'http://localhost:3300', 'content-type': 'application/json', 'user-agent': agent, cookie } })
async function admin() {
  const c = client(t)
  assert.equal((await c.post('/api/admin/login', ADMIN)).status, 204)
  return c
}
const insight = async (days = 30) => (await (await admin()).get(`/api/admin/insight?days=${days}`)).json() as Promise<any>
const publicId = async (c: ReturnType<typeof client>) => (await c.me()).family.id as string

test('without both variables there is no admin page', async () => {
  const { app } = t
  const { createApp } = await import('../app.ts'), { readConfig } = await import('../config.ts'), { createAuth } = await import('../auth.ts')
  const config = readConfig({ DATABASE_URL: 'postgres://x:x@127.0.0.1:1/x', BETTER_AUTH_SECRET: 's'.repeat(32), BETTER_AUTH_URL: 'http://localhost:3300' })
  const off = createApp({ config, pool: t.pool, hub: t.hub, auth: createAuth(config, t.pool, async () => {}, t.hub) })
  for (const [path, method] of [['login', 'POST'], ['insight', 'GET']]) {
    assert.equal((await off.request(`/api/admin/${path}`, { method, headers: { origin: 'http://localhost:3300' } })).status, 404, path)
  }
  assert.equal((await app.request('/admin')).headers.get('x-robots-tag'), 'noindex')
})

test('only the right email and password open it', async () => {
  const c = client(t)
  assert.equal((await c.get('/api/admin/insight')).status, 401)
  for (const wrong of [{}, { email: ADMIN.email }, { ...ADMIN, password: 'a-long-test-passwore' }, { ...ADMIN, email: 'other@example.com' }, { ...ADMIN, password: [ADMIN.password] }]) {
    const r = await c.post('/api/admin/login', wrong)
    assert.deepEqual([r.status, r.headers.getSetCookie()], [401, []])
  }
  // Someone with a family is not an admin.
  await c.startFamily('Ana', 'wife')
  assert.equal((await c.get('/api/admin/insight')).status, 401)

  const r = await c.post('/api/admin/login', { ...ADMIN, email: ' Admin@Example.com ' })
  assert.equal(r.status, 204)
  const cookie = r.headers.getSetCookie().find(l => l.startsWith('admin='))!
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /SameSite=Strict/i)
  assert.match(cookie, /Path=\/api\/admin/i)
  assert.equal((await c.get('/api/admin/insight')).status, 200)
  assert.equal((await c.post('/api/admin/logout')).status, 204)
  assert.equal((await c.get('/api/admin/insight')).status, 401)
})

test('a made up or old login does not work', async () => {
  const c = client(t), r = await c.post('/api/admin/login', ADMIN)
  const [value] = r.headers.getSetCookie().find(l => l.startsWith('admin='))!.slice('admin='.length).split(';')
  const ask = async (v: string) => (await t.app.request('/api/admin/insight', { headers: { cookie: `admin=${v}` } })).status
  assert.equal(await ask(value), 200)
  const later = String(Date.now() + 9e9)
  assert.equal(await ask(value.replace(/^\d+/, later)), 401)
  assert.equal(await ask(later), 401)
  const real = Date.now
  try {
    Date.now = () => real() + 13 * 3_600_000
    assert.equal(await ask(value), 401)
  } finally {
    Date.now = real
  }
})

test('someone who tries many passwords has to wait', async () => {
  const { createApp } = await import('../app.ts'), { readConfig } = await import('../config.ts'), { createAuth } = await import('../auth.ts')
  const config = readConfig({ DATABASE_URL: 'postgres://x:x@127.0.0.1:1/x', BETTER_AUTH_SECRET: 's'.repeat(32), BETTER_AUTH_URL: 'http://localhost:3300', ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password })
  const app = createApp({ config, pool: t.pool, hub: t.hub, auth: createAuth(config, t.pool, async () => {}, t.hub) })
  const answers = []
  for (let i = 0; i < 11; i++) answers.push((await app.request('/api/admin/login', { method: 'POST', body: '{}', headers: { origin: 'http://localhost:3300' } })).status)
  assert.deepEqual(answers, [...Array(10).fill(401), 429])
})

test('each visitor counts once a day, under where they came from first', async () => {
  for (const [agent, from] of [['a', 'www.google.com'], ['a', 'x.com'], ['b', 'google.com'], ['c', ''], ['d', 'localhost'], ['Googlebot/2.1', 'google.com']]) {
    assert.equal((await visit(agent, { from })).status, 204)
  }
  const i = await insight(7)
  assert.equal(i.days.length, 7)
  assert.deepEqual(i.days.at(-1), { day: new Date().toISOString().slice(0, 10), visitors: 4 })
  assert.deepEqual(i.sources, [{ name: '', visitors: 2 }, { name: 'google.com', visitors: 2 }])
  for (const from of ['https://x.com/secret?token=1', 'a b', '<b>', 'x'.repeat(300), 7]) await visit(`odd ${from}`, { from })
  assert.deepEqual((await insight(7)).sources, [{ name: '', visitors: 7 }, { name: 'google.com', visitors: 2 }])
})

test('what is kept cannot be led back to anyone', async () => {
  await visit('Some Browser 1.0', { from: 'x.com' })
  const { rows: [first] } = await t.pool.query('select * from insight')
  assert.doesNotMatch(JSON.stringify(first), /Some Browser|127\.0\.0\.1/)
  // The next day has another key, and the old one is gone.
  const real = Date.now, RealDate = Date
  const tomorrow = real() + 86_400_000
  try {
    globalThis.Date = class extends RealDate { constructor(v?: any) { super(v ?? tomorrow) } static now() { return tomorrow } } as DateConstructor
    await visit('Some Browser 1.0', { from: 'x.com' })
  } finally {
    globalThis.Date = RealDate
  }
  const { rows } = await t.pool.query('select distinct visitor from insight'), { rows: keys } = await t.pool.query('select * from insight_key')
  assert.equal(rows.length, 2)
  assert.equal(keys.length, 1)
  await t.pool.query('delete from insight_key')
})

test('families opened and copied most: shown ones by their gallery name, hidden ones together', async () => {
  const ana = client(t), eva = client(t), hid = client(t), copier = client(t)
  await ana.startFamily('Ana', 'wife')
  await eva.startFamily('Eva', 'wife')
  await hid.startFamily('Hidden Hana', 'wife')
  await eva.patch('/api/family', { name: 'The Lim Family' })
  const [a, e, h] = [await publicId(ana), await publicId(eva), await publicId(hid)]
  for (const agent of ['1', '2', '2']) await visit(agent, { family: e })
  await visit('1', { family: a })
  await visit('1', { family: h })
  await visit('1', { family: 'example-santoso' })
  for (const none of ['nothere234', 'example-nobody', 5]) assert.equal((await visit('1', { family: none })).status, 204)
  await hid.patch('/api/family', { listed: false })
  // Not shown to others, so nobody can open it now.
  await visit('3', { family: h })

  await copier.anonymous()
  assert.equal((await copier.post('/api/families', { name: 'Cici', role: 'wife', from: e })).status, 201)

  const i = await insight()
  assert.deepEqual(i.opened, [
    { id: e, name: { auto: false, text: 'The Lim Family' }, count: 2 },
    ...[{ id: a, name: { auto: true, names: ['Ana'] }, count: 1 }, { id: 'example-santoso', name: null, count: 1 }, { id: null, name: null, count: 1 }]
      .sort((x, y) => i.opened.findIndex((o: any) => o.id === x.id) - i.opened.findIndex((o: any) => o.id === y.id)),
  ])
  assert.deepEqual(i.copied, [{ id: e, name: { auto: false, text: 'The Lim Family' }, count: 1 }])
  assert.doesNotMatch(JSON.stringify(i), /Hana|Cici/)
  assert.ok(!JSON.stringify(i).includes(h))
})

test('members do not count when they open their own family', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  await ana.post('/api/visit', { family: await publicId(ana) })
  assert.deepEqual((await insight()).opened, [])
})

test('recent activity says what happened, to the hour, and never who', async () => {
  const ana = client(t), ben = client(t), copier = client(t)
  await ana.startFamily('Ana', 'wife')
  await ben.anonymous()
  const { id, invitation } = (await ana.me()).family
  await ben.post(`/api/invitations/${invitation.url.split('/join/')[1]}/accept`, { name: 'Ben', role: 'husband' })
  await t.pool.query(`insert into roadmap_version (family_id, number, confirmed_by_wife, confirmed_by_husband, snapshot) select id, 1, true, true, '[]' from family`)
  await copier.anonymous()
  await copier.post('/api/families', { name: 'Cici', role: 'wife', from: id })
  const { recent, ...rest } = await insight()
  assert.deepEqual(recent.map((r: any) => r.type).sort(), ['copied', 'joined', 'published', 'started', 'started'])
  for (const r of recent) assert.deepEqual([Object.keys(r).sort(), r.at.slice(14)], [['at', 'type'], '00:00.000Z'])
  assert.doesNotMatch(JSON.stringify({ recent, ...rest, opened: 0, copied: 0 }), /Ana|Ben|Cici/)
  assert.deepEqual(rest.totals, { families: 2, couples: 1, published: 1 })
})
