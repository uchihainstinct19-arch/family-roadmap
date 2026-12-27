import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { client, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

type Client = ReturnType<typeof client>
const answer = async (r: Response) => [r.status, await r.json()]
async function person() {
  const c = client(t)
  await c.anonymous()
  return c
}
async function value(c: Client, name: string, path = '/api/own/values'): Promise<string> {
  const r = await c.post(path, { name })
  assert.equal(r.status, 201)
  return (await r.json() as any).id
}
async function mission(c: Client, title: string, valueIds: string[] = []): Promise<string> {
  const { id } = await (await c.post('/api/missions')).json() as any
  assert.equal((await c.patch(`/api/missions/${id}`, { title, valueIds })).status, 204)
  return id
}
/** The names of the values a mission serves, as its author sees them. */
const serves = (m: any, values: any[]) => m.valueIds.map((id: string) => values.find(v => v.id === id)?.name).sort()

/** Ana, with a login, a family that has Faith, a mission, and Ben. A temporary person writes two missions and signs in as Ana. */
async function setAside() {
  const [ana, ben] = [await person(), await person()]
  await ana.post('/api/families', { name: 'Ana', role: 'wife' })
  await value(ana, 'Faith', '/api/family/values')
  await mission(ana, 'Here already')
  await ana.signInWithCode('ana@example.com')
  await ben.post(`/api/invitations/${(await ana.me()).family.invitation.url.split('/join/')[1]}/accept`, { name: 'Ben', role: 'husband' })
  const temporary = await person()
  const [faith, music] = [await value(temporary, 'iman'), await value(temporary, 'Music')]
  await mission(temporary, 'See the sea', [faith, music])
  await mission(temporary, 'Learn to sail')
  await temporary.signInWithCode('ana@example.com')
  return { ana, ben, ids: (await ana.me()).own.missions.map((m: any) => m.id) as string[] }
}

test('values can be kept without a family', async () => {
  const c = await person()
  const faith = await value(c, ' iman ')
  assert.deepEqual((await c.me()).own.values, [{ id: faith, presetKey: 'faith', name: 'Faith', quadrant: null }])
  assert.deepEqual(await answer(await c.post('/api/own/values', { name: 'FAITH' })), [409, { error: 'duplicate' }])
  assert.deepEqual(await answer(await c.post('/api/own/values', { name: ' ' })), [400, { error: 'invalid', field: 'name' }])
  await mission(c, 'Read together', [faith])
  const other = await person()
  assert.equal((await other.del(`/api/own/values/${faith}`)).status, 404)
  assert.equal((await c.del(`/api/own/values/${faith}`)).status, 204)
  assert.deepEqual((await c.me()).own.missions[0].valueIds, [])
  for (let i = 0; i < 30; i++) await value(c, `v${i}`)
  assert.deepEqual(await answer(await c.post('/api/own/values', { name: 'one more' })), [409, { error: 'full' }])
  assert.equal((await client(t).post('/api/own/values', { name: 'x' })).status, 401)
})

test('a member keeps values in the family, not on their own', async () => {
  const c = client(t)
  await c.startFamily('Ana', 'wife')
  assert.deepEqual(await answer(await c.post('/api/own/values', { name: 'Faith' })), [409, { error: 'in_family' }])
})

test('starting a family takes missions and values along as drafts', async () => {
  const c = await person()
  const [faith, music] = [await value(c, 'Faith'), await value(c, 'Music')]
  await mission(c, 'Read together', [faith])
  await mission(c, 'See the sea')
  assert.equal((await c.post('/api/families', { name: 'Ana', role: 'wife' })).status, 201)
  const { family, own } = await c.me()
  assert.deepEqual(own, { values: [], missions: [] })
  assert.deepEqual(family.values.map((v: any) => [v.name, v.quadrant]), [['Faith', null], ['Music', null]])
  assert.deepEqual(family.written.mine.map((m: any) => [m.title, m.submitted, serves(m, family.values)]), [['Read together', false, ['Faith']], ['See the sea', false, []]])
  assert.equal((await t.pool.query('select 1 from family_value')).rowCount, 2, `${faith} and ${music} have moved, not doubled`)
})

test('starting from a copy with the same values doubles none', async () => {
  const source = client(t)
  await source.startFamily('Cid', 'husband')
  const theirs = await value(source, 'Faith', '/api/family/values')
  await source.patch(`/api/family/values/${theirs}`, { quadrant: 'do' })
  const c = await person()
  await mission(c, 'Read together', [await value(c, 'Iman'), await value(c, 'Music')])
  await c.post('/api/families', { name: 'Ana', role: 'wife', from: (await source.me()).family.id })
  const { family } = await c.me()
  assert.deepEqual(family.values.map((v: any) => [v.name, v.quadrant]), [['Faith', 'do'], ['Music', null]])
  assert.deepEqual(serves(family.written.mine[0], family.values), ['Faith', 'Music'])
})

test('a login that has a family keeps the missions aside', async () => {
  const { ana, ben } = await setAside()
  const me = await ana.me()
  assert.deepEqual(me.own.missions.map((m: any) => m.title), ['See the sea', 'Learn to sail'])
  assert.deepEqual(me.family.written.mine.map((m: any) => m.title), ['Here already'])
  assert.doesNotMatch(await (await ben.get('/api/me')).text(), /sea|sail/)
})

test('one set aside is added as a private draft, without values the family does not have', async () => {
  const { ana, ben, ids } = await setAside()
  const events = (await ben.get('/api/events')).body!.pipeThrough(new TextDecoderStream()).getReader()
  await events.read()
  let told = false
  events.read().then(() => { told = true })
  assert.deepEqual(await answer(await ana.post(`/api/missions/${ids[0]}/adopt`)), [200, { left: [{ presetKey: null, name: 'Music' }] }])
  const { family, own } = await ana.me()
  assert.deepEqual(family.values.map((v: any) => v.name), ['Faith'])
  assert.deepEqual(family.written.mine.map((m: any) => [m.title, m.submitted, serves(m, family.values)]), [['Here already', false, []], ['See the sea', false, ['Faith']]])
  assert.deepEqual(own.missions.map((m: any) => m.title), ['Learn to sail'])
  assert.equal((await ben.me()).family.written.partner, null)
  await wait(100)
  assert.equal(told, false)
  await events.cancel()
  assert.equal((await ana.post(`/api/missions/${ids[0]}/adopt`)).status, 404)
})

test('nothing is added to submitted missions', async () => {
  const { ana, ids } = await setAside()
  await ana.post('/api/missions/submit')
  assert.deepEqual(await answer(await ana.post(`/api/missions/${ids[0]}/adopt`)), [409, { error: 'submitted' }])
})

test('one set aside is deleted for good', async () => {
  const { ana, ids } = await setAside()
  assert.equal((await ana.del(`/api/missions/${ids[0]}`)).status, 204)
  assert.deepEqual((await ana.me()).own.missions.map((m: any) => m.title), ['Learn to sail'])
})

test('nobody adds or deletes what someone else set aside', async () => {
  const { ana, ben, ids } = await setAside()
  assert.equal((await ben.post(`/api/missions/${ids[0]}/adopt`)).status, 404)
  assert.equal((await ben.del(`/api/missions/${ids[0]}`)).status, 404)
  assert.equal((await ana.me()).own.missions.length, 2)
})

test('without a family there is nowhere to add it', async () => {
  const c = await person()
  assert.deepEqual(await answer(await c.post(`/api/missions/${await mission(c, 'Mine')}/adopt`)), [409, { error: 'no_family' }])
})

test('signing in to a login without a family puts the same values together', async () => {
  const before = await person()
  await mission(before, 'Read together', [await value(before, 'Faith'), await value(before, 'Health')])
  await before.signInWithCode('ana.values@example.com')
  const temporary = await person()
  await mission(temporary, 'See the sea', [await value(temporary, 'iman'), await value(temporary, 'Music')])
  await temporary.signInWithCode('ana.values@example.com')
  const { own } = await temporary.me()
  assert.deepEqual(own.values.map((v: any) => v.name).sort(), ['Faith', 'Health', 'Music'])
  assert.deepEqual(Object.fromEntries(own.missions.map((m: any) => [m.title, serves(m, own.values)])), { 'Read together': ['Faith', 'Health'], 'See the sea': ['Faith', 'Music'] })
})
