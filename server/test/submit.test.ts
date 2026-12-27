import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { client, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

type Client = ReturnType<typeof client>
/** Ana and Ben in one family that has a value. */
async function couple() {
  const [ana, ben] = [client(t), client(t)]
  await ana.startFamily('Ana', 'wife')
  await ana.post('/api/family/values', { name: 'Faith' })
  const f = (await ana.me()).family
  await ben.anonymous()
  assert.equal((await accept(ben, f)).status, 200)
  await ana.post('/api/me/notices/read')
  return { ana, ben, publicId: f.id as string }
}
const accept = (c: Client, f: any) => c.post(`/api/invitations/${f.invitation.url.split('/join/')[1]}/accept`, { name: 'Ben', role: 'husband' })
async function add(c: Client, fields: object = {}): Promise<string> {
  const { id } = await (await c.post('/api/missions')).json() as any
  assert.equal((await c.patch(`/api/missions/${id}`, { title: 'A mission', ...fields })).status, 204)
  return id
}
const answer = async (r: Response) => [r.status, await r.json()]
const seen = async (c: Client) => (await c.me()).family.written.partner
const submit = (c: Client) => c.post('/api/missions/submit')

test('a draft never leaves its author', async () => {
  const { ana, ben, publicId } = await couple()
  const id = await add(ana, { title: 'SECRET', description: 'SECRET', outcome: 'SECRET' })
  const { id: step } = await (await ana.post(`/api/missions/${id}/milestones`)).json() as any
  await ana.patch(`/api/missions/${id}/milestones/${step}`, { title: 'SECRET' })
  const cid = client(t)
  await cid.startFamily('Cid', 'husband')
  for (const path of ['/api/me', '/api/gallery', `/api/families/${publicId}`]) {
    for (const who of [ben, cid, client(t)]) assert.doesNotMatch(await (await who.get(path)).text(), new RegExp(`SECRET|${id}`))
  }
  const me = await ben.me()
  assert.equal(me.family.written.partner, null)
  assert.deepEqual(me.notices, [])
})

test('submitting shows them all to the partner, and tells them once', async () => {
  const { ana, ben } = await couple()
  await add(ana, { title: 'Our own home' })
  await add(ana, { title: 'See the sea', importance: 5 })
  assert.equal((await submit(ana)).status, 204)
  assert.equal((await submit(ana)).status, 204)
  const me = await ben.me()
  assert.deepEqual(me.family.written.partner.map((m: any) => [m.title, m.importance, m.submitted]), [['Our own home', 3, true], ['See the sea', 5, true]])
  assert.deepEqual(me.family.written.mine, [])
  assert.deepEqual(me.notices.map((n: any) => [n.type, n.params]), [['submitted', { name: 'Ana', missions: 2 }]])
  assert.deepEqual((await ana.me()).notices.map((n: any) => n.type), ['joined'])
})

test('submitted missions are never public before publishing', async () => {
  const { ana, publicId } = await couple()
  await add(ana, { title: 'Our own home' })
  await submit(ana)
  const text = await (await client(t).get(`/api/families/${publicId}`)).text()
  assert.deepEqual(JSON.parse(text).missions, [])
  assert.doesNotMatch(text, /Our own home|importance|written/)
})

test('reopening makes them private again, count included', async () => {
  const { ana, ben } = await couple()
  const id = await add(ana)
  await submit(ana)
  assert.equal((await ana.post('/api/missions/reopen')).status, 204)
  const me = await ben.me()
  assert.equal(me.family.written.partner, null)
  assert.deepEqual(me.notices, [])
  assert.equal((await ana.patch(`/api/missions/${id}`, { title: 'Better' })).status, 204)
})

test('one unsubmitted mission hides all of them', async () => {
  const { ana, ben } = await couple()
  await add(ana)
  const id = await add(ana)
  await submit(ana)
  await t.pool.query('update mission set submitted_at = null where id = $1', [id])
  assert.equal(await seen(ben), null)
})

test('a submitted mission cannot be changed', async () => {
  const { ana } = await couple()
  const id = await add(ana)
  const { id: step } = await (await ana.post(`/api/missions/${id}/milestones`)).json() as any
  await submit(ana)
  const before = (await ana.me()).family.written.mine
  const tries = () => [
    ana.patch(`/api/missions/${id}`, { title: 'Late' }), ana.patch(`/api/missions/${id}/milestones/${step}`, { title: 'Late' }),
    ana.del(`/api/missions/${id}/milestones/${step}`), ana.post(`/api/missions/${id}/milestones`), ana.post('/api/missions'), ana.del(`/api/missions/${id}`),
  ]
  for (const r of await Promise.all(tries())) assert.deepEqual(await answer(r), [409, { error: 'submitted' }])
  assert.deepEqual((await ana.me()).family.written.mine, before)
})

test('every mission needs a title, and there must be one', async () => {
  const { ana, ben } = await couple()
  assert.deepEqual(await answer(await submit(ana)), [409, { error: 'empty' }])
  await add(ana)
  const id = await add(ana, { title: '' })
  assert.deepEqual(await answer(await submit(ana)), [409, { error: 'untitled', id }])
  assert.equal(await seen(ben), null)
})

test('someone without a family has nobody to submit to', async () => {
  const c = client(t)
  await c.anonymous()
  await add(c)
  assert.deepEqual(await answer(await submit(c)), [409, { error: 'no_family' }])
  assert.deepEqual(await answer(await c.post('/api/missions/reopen')), [409, { error: 'no_family' }])
})

test('submitting and adding at the same moment leaves no draft behind', async () => {
  const { ana } = await couple()
  await add(ana)
  for (let i = 0; i < 20; i++) {
    const [added] = await Promise.all([ana.post('/api/missions'), submit(ana)])
    const states = new Set((await ana.me()).family.written.mine.map((m: any) => m.submitted))
    assert.equal(states.size, 1, `round ${i}, adding answered ${added.status}`)
    await ana.post('/api/missions/reopen')
    await t.pool.query(`update mission set title = 'x'`)
  }
})

test('a partner who joined with missions counts as submitted', async () => {
  const [ana, ben] = [client(t), client(t)]
  await ana.startFamily('Ana', 'wife')
  await ben.anonymous()
  await add(ben, { title: 'Brought along' })
  assert.equal((await accept(ben, (await ana.me()).family)).status, 200)
  assert.deepEqual((await seen(ana)).map((m: any) => m.title), ['Brought along'])
  assert.deepEqual(await answer(await ben.post('/api/missions')), [409, { error: 'locked' }])
  await ana.post('/api/family/values', { name: 'Faith' })
  assert.deepEqual(await answer(await ben.post('/api/missions')), [409, { error: 'submitted' }])
})
