import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { seedFamily } from '../seed.ts'
import { client, signInAs, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('truncate "user", family, verification cascade'))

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

test('listening needs a family', async () => {
  const c = client(t)
  assert.equal((await c.get('/api/events')).status, 401)
  await c.anonymous()
  assert.equal((await c.get('/api/events')).status, 404)
})

test('closing the hub ends every connection', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  const heard = await Promise.all([listen(ana), listen(ana)])
  t.hub.closeAll()
  await wait(50)
  assert.deepEqual(heard.map(h => h.done), [true, true])
})
