import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { after, before, beforeEach, test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { seedFamily } from '../seed.ts'
import { client, signInAs, TEST_URL, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

/** Collects everything one page hears. */
async function listen(c: ReturnType<typeof client>) {
  const r = await c.get('/api/events')
  assert.equal(r.status, 200)
  assert.match(r.headers.get('content-type') ?? '', /^text\/event-stream/)
  const heard = { text: '', done: false, stop: () => reader.cancel() }
  const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader()
  ;(async () => {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) { heard.done = true; return }
      heard.text += value
    }
  })()
  await wait(20)
  heard.text = ''
  return heard
}

test('a change is announced to the family and to nobody else, without any data', async () => {
  const { userIds } = await seedFamily(t.pool)
  const [wife, husband, other] = [await signInAs(t, userIds.wife), await signInAs(t, userIds.husband), client(t)]
  await other.startFamily('Tom', 'husband')
  const [a, b, c] = await Promise.all([wife, husband, other].map(listen))
  assert.equal((await wife.patch('/api/family', { description: 'Hello' })).status, 204)
  await wait(200)
  assert.equal(a.text, 'event: changed\ndata: \n\n')
  assert.equal(b.text, 'event: changed\ndata: \n\n')
  assert.equal(c.text, '')
  await Promise.all([a, b, c].map(x => x.stop()))
})

test('a refused change is not announced', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  const heard = await listen(ana)
  assert.equal((await ana.patch('/api/family', { startingYear: 1200 })).status, 400)
  await ana.get('/api/me')
  await wait(100)
  assert.equal(heard.text, '')
  await heard.stop()
})

test('joining and declining are announced, also to the family that closes', async () => {
  const [ana, ben] = [client(t), client(t)]
  await ana.startFamily('Ana', 'wife')
  await ben.startFamily('Ben', 'husband')
  const link = async () => (await ana.me()).family.invitation.url.split('/join/')[1]
  const [a, b] = await Promise.all([ana, ben].map(listen))
  assert.equal((await client(t).post(`/api/invitations/${await link()}/decline`)).status, 204)
  await wait(50)
  assert.match(a.text, /changed/)
  await ana.post('/api/family/invitation')
  await wait(50)
  a.text = ''
  assert.equal((await ben.post(`/api/invitations/${await link()}/accept`, { name: 'Ben', role: 'husband' })).status, 200)
  await wait(50)
  assert.match(a.text, /changed/)
  assert.match(b.text, /changed/)
  await Promise.all([a.stop(), b.stop()])
})

test('listening needs an account', async () => {
  const c = client(t)
  assert.equal((await c.get('/api/events')).status, 401)
  await c.anonymous()
  await (await listen(c)).stop()
})

test('a change to a draft reaches only its author', async () => {
  const { userIds } = await seedFamily(t.pool)
  const [wife, husband] = [await signInAs(t, userIds.wife), await signInAs(t, userIds.husband)]
  const [one, two, his] = [await listen(wife), await listen(wife), await listen(husband)]
  await t.pool.query(`update family set review_state = 'before'`)
  const { rows: [{ id }] } = await t.pool.query('update mission set submitted_at = null where owner_user_id = $1 returning id', [userIds.wife])
  assert.equal((await wife.patch(`/api/missions/${id}`, { title: 'Secret' })).status, 204)
  await wait(200)
  assert.equal(one.text, 'event: changed\ndata: \n\n')
  assert.equal(two.text, one.text)
  assert.equal(his.text, '')
  await Promise.all([one, two, his].map(x => x.stop()))
})

test('someone without a family hears their own changes, and that a family starts', async () => {
  const c = client(t)
  await c.anonymous()
  const heard = await listen(c)
  await c.post('/api/missions')
  await wait(50)
  assert.equal(heard.text, 'event: changed\ndata: \n\n')
  await c.post('/api/families', { name: 'Ana', role: 'wife' })
  await wait(50)
  assert.equal(heard.text, 'event: changed\ndata: \n\n'.repeat(2))
  await heard.stop()
})

test('closing the hub ends every connection', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  const heard = await Promise.all([listen(ana), listen(ana)])
  t.hub.closeAll()
  await wait(50)
  assert.deepEqual(heard.map(h => h.done), [true, true])
})

test('a server with pages open stops at once', async () => {
  const url = 'http://localhost:3309'
  const server = spawn('node', ['server/index.ts'], { env: {
    PATH: process.env.PATH, PORT: '3309', DATABASE_URL: TEST_URL, BETTER_AUTH_URL: url, BETTER_AUTH_SECRET: 'stop-test-secret-'.repeat(2), RATE_LIMIT: 'false',
  } })
  try {
    await once(server.stdout, 'data')
    const post = (path: string, body: object, cookie = '') => fetch(url + path, { method: 'POST', body: JSON.stringify(body), headers: { origin: url, 'content-type': 'application/json', cookie } })
    const cookie = (await post('/api/auth/sign-in/anonymous', {})).headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
    await post('/api/families', { name: 'Ana', role: 'wife' }, cookie)
    const pages = await Promise.all([1, 2, 3].map(() => fetch(`${url}/api/events`, { headers: { cookie } })))
    assert.deepEqual(pages.map(p => p.status), [200, 200, 200])
    const from = Date.now()
    server.kill('SIGTERM')
    assert.deepEqual(await once(server, 'exit'), [0, null])
    assert.ok(Date.now() - from < 2000, `it took ${Date.now() - from} ms`)
  } finally {
    server.kill('SIGKILL')
  }
})
