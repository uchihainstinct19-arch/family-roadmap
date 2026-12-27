import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { exampleFamilies } from '../../shared/examples.ts'
import { client, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

type Client = ReturnType<typeof client>
const year = new Date().getFullYear()
const written = async (c: Client) => (await c.me()).family.written.mine
async function ana(value = 'Faith') {
  const c = client(t)
  await c.startFamily('Ana', 'wife')
  const { id } = await (await c.post('/api/family/values', { name: value })).json() as any
  return { c, value: id as string }
}
async function add(c: Client, fields?: object): Promise<string> {
  const r = await c.post('/api/missions')
  assert.equal(r.status, 201)
  const { id } = await r.json() as any
  if (fields) assert.equal((await c.patch(`/api/missions/${id}`, fields)).status, 204)
  return id
}
const answer = async (r: Response) => [r.status, await r.json()]

test('a mission is written field by field', async () => {
  const { c, value } = await ana()
  await c.patch('/api/family', { startingYear: year + 1 })
  const id = await add(c)
  const blank = {
    id, title: '', description: '', category: 'family', flag: 'want', must: 5, want: 7, can: 5, startYear: year + 1, years: 3,
    valueIds: [], outcome: '', milestones: [], importance: 3, submitted: false,
    shared: false, status: 'planned', column: 'want', position: 0, planned: false, dependsOn: null, movedBy: null, startMonth: null,
  }
  assert.deepEqual(await written(c), [blank])
  const fields = {
    title: 'Our own home', description: 'Room for everyone', category: 'home', flag: 'can', must: 0, want: 10, can: 8, startYear: 2031, years: 0,
    valueIds: [value], outcome: 'We hold the keys', importance: 5,
  }
  for (const [k, v] of Object.entries(fields)) assert.equal((await c.patch(`/api/missions/${id}`, { [k]: v })).status, 204, k)
  assert.deepEqual(await written(c), [{ ...blank, ...fields, column: 'could' }])
  assert.equal((await c.del(`/api/missions/${id}`)).status, 204)
  assert.deepEqual(await written(c), [])
})

test('a new mission starts in the family’s first year or this one', async () => {
  const { c } = await ana()
  for (const [first, starts] of [[2040, 2040], [1990, year]]) {
    await c.patch('/api/family', { startingYear: first })
    await add(c)
    assert.equal((await written(c)).at(-1).startYear, starts)
  }
})

test('fields out of range are refused by name', async () => {
  const { c } = await ana()
  const id = await add(c)
  const before = await written(c)
  const bad: [string, unknown][] = [
    ['title', 'x'.repeat(81)], ['title', 5], ['description', 'x'.repeat(501)], ['outcome', 'x'.repeat(301)], ['years', 81], ['years', -1], ['years', 1.5],
    ['startYear', 1949], ['startYear', 2151], ['flag', 'later'], ['must', 11], ['want', -1], ['can', '5'], ['importance', 0], ['importance', 6], ['category', 'x'], ['valueIds', ['x']], ['valueIds', 'x'],
  ]
  for (const [field, v] of bad) assert.deepEqual(await answer(await c.patch(`/api/missions/${id}`, { [field]: v })), [400, { error: 'invalid', field }], `${field} ${v}`)
  assert.deepEqual(await answer(await c.patch(`/api/missions/${id}`, {})), [400, { error: 'invalid', field: 'body' }])
  assert.deepEqual(await written(c), before)
})

test('milestones keep the order they were added in', async () => {
  const { c } = await ana()
  const id = await add(c, { years: 6 })
  const steps: string[] = []
  for (const title of ['Save', 'Search', 'Buy']) {
    const r = await c.post(`/api/missions/${id}/milestones`)
    assert.equal(r.status, 201)
    steps.push((await r.json() as any).id)
    assert.equal((await c.patch(`/api/missions/${id}/milestones/${steps.at(-1)}`, { title })).status, 204)
  }
  assert.deepEqual((await written(c))[0].milestones[2], { id: steps[2], title: 'Buy', after: 6, month: null, done: false })
  assert.equal((await c.patch(`/api/missions/${id}/milestones/${steps[0]}`, { after: 40 })).status, 204)
  assert.deepEqual((await written(c))[0].milestones.map((s: any) => [s.title, s.after]), [['Save', 40], ['Search', 6], ['Buy', 6]])
  assert.deepEqual(await answer(await c.patch(`/api/missions/${id}/milestones/${steps[0]}`, { after: 81 })), [400, { error: 'invalid', field: 'after' }])
  assert.equal((await c.del(`/api/missions/${id}/milestones/${steps[1]}`)).status, 204)
  assert.equal((await c.del(`/api/missions/${id}/milestones/${steps[1]}`)).status, 404)
  assert.deepEqual((await written(c))[0].milestones.map((s: any) => s.title), ['Save', 'Buy'])
  await t.pool.query('insert into mission_milestone (mission_id) select $1 from generate_series(1, 28)', [id])
  assert.deepEqual(await answer(await c.post(`/api/missions/${id}/milestones`)), [409, { error: 'full' }])
})

test('missions wait for the first value', async () => {
  const c = client(t)
  await c.startFamily('Ana', 'wife')
  assert.deepEqual(await answer(await c.post('/api/missions')), [409, { error: 'locked' }])
  await c.post('/api/family/values', { name: 'Faith' })
  await add(c)
})

test('a mission of someone else does not exist', async () => {
  const { c } = await ana()
  const id = await add(c, { title: 'Mine' })
  const { id: step } = await (await c.post(`/api/missions/${id}/milestones`)).json() as any
  const before = await written(c)
  const [ben, cid] = [client(t), client(t)]
  await ben.anonymous()
  await ben.post(`/api/invitations/${(await c.me()).family.invitation.url.split('/join/')[1]}/accept`, { name: 'Ben', role: 'husband' })
  await cid.anonymous()
  for (const other of [ben, cid]) {
    const tries = [
      other.patch(`/api/missions/${id}`, { title: 'Theirs' }), other.del(`/api/missions/${id}`), other.post(`/api/missions/${id}/milestones`),
      other.patch(`/api/missions/${id}/milestones/${step}`, { title: 'Theirs' }), other.del(`/api/missions/${id}/milestones/${step}`),
    ]
    for (const r of await Promise.all(tries)) assert.equal(r.status, 404)
  }
  assert.equal((await c.patch('/api/missions/nothing', { title: 'x' })).status, 404)
  assert.equal((await client(t).post('/api/missions')).status, 401)
  assert.deepEqual(await written(c), before)
})

test('values of another family are left out', async () => {
  const [{ c, value }, other] = [await ana(), await ana()]
  const id = await add(c, { valueIds: [value, other.value, value] })
  assert.deepEqual((await written(c))[0].valueIds, [value])
  await c.patch(`/api/missions/${id}`, { valueIds: [] })
  assert.deepEqual((await written(c))[0].valueIds, [])
})

test('someone without a family writes missions too', async () => {
  const c = client(t)
  await c.anonymous()
  assert.deepEqual((await c.me()).own, { values: [], missions: [] })
  await add(c, { title: 'See the sea' })
  const me = await c.me()
  assert.equal(me.family, null)
  assert.deepEqual(me.own.missions.map((m: any) => [m.title, m.startYear]), [['See the sea', year]])
})

test('copied missions are there to edit', async () => {
  const source = exampleFamilies(en => en).find(f => f.missions.length > 2)!
  const c = client(t)
  await c.anonymous()
  assert.equal((await c.post('/api/families', { name: 'Ana', role: 'wife', from: source.id })).status, 201)
  const mine = await written(c)
  assert.deepEqual(mine.map((m: any) => [m.title, m.valueIds.length, m.milestones.map((s: any) => s.title)]),
    source.missions.map(m => [m.title, m.valueIds.length, m.milestones.map(s => s.title)]))
  assert.equal((await c.patch(`/api/missions/${mine[0].id}`, { title: 'Ours now' })).status, 204)
})

test('the hundredth mission is the last', async () => {
  const { c } = await ana()
  await t.pool.query(`insert into mission (owner_user_id, family_id, start_year) select user_id, family_id, 2027 from family_member, generate_series(1, 99)`)
  await add(c)
  assert.deepEqual(await answer(await c.post('/api/missions')), [409, { error: 'full' }])
})

test('a month may be given, and taken away again', async () => {
  const { c } = await ana()
  const id = await add(c)
  const { id: step } = await (await c.post(`/api/missions/${id}/milestones`)).json() as any
  const months = async () => { const [m] = await written(c); return [m.startMonth, m.milestones[0].month] }
  assert.deepEqual(await months(), [null, null])
  for (const month of [4, 12, null]) {
    assert.equal((await c.patch(`/api/missions/${id}`, { startMonth: month })).status, 204)
    assert.equal((await c.patch(`/api/missions/${id}/milestones/${step}`, { month })).status, 204)
    assert.deepEqual(await months(), [month, month])
  }
  await c.patch(`/api/missions/${id}`, { startMonth: 4 })
  await c.patch(`/api/missions/${id}`, { title: 'Same month' })
  assert.deepEqual(await months(), [4, null])
  for (const month of [0, 13, 1.5, '3']) assert.equal((await c.patch(`/api/missions/${id}`, { startMonth: month })).status, 400)
})
