import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { client, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

type Client = ReturnType<typeof client>
const answer = async (r: Response) => [r.status, r.status === 204 ? null : await r.json()]
async function add(c: Client, title: string, fields: object = {}): Promise<string> {
  const { id } = await (await c.post('/api/missions')).json() as any
  assert.equal((await c.patch(`/api/missions/${id}`, { title, ...fields })).status, 204)
  return id
}
/** Ana and Ben with a value and one mission each. */
async function couple({ submitted = true } = {}) {
  const [ana, ben] = [client(t), client(t)]
  await ana.startFamily('Ana', 'wife')
  await ana.post('/api/family/values', { name: 'Faith' })
  const f = (await ana.me()).family
  await ben.anonymous()
  assert.equal((await ben.post(`/api/invitations/${f.invitation.url.split('/join/')[1]}/accept`, { name: 'Ben', role: 'husband' })).status, 200)
  const hers = await add(ana, 'Our own home', { flag: 'must', startYear: 2030, years: 4 }), his = await add(ben, 'See the sea', { startYear: 2031, years: 2 })
  if (submitted) for (const c of [ana, ben]) assert.equal((await c.post('/api/missions/submit')).status, 204)
  return { ana, ben, hers, his, publicId: f.id as string }
}
async function reviewing() {
  const all = await couple()
  assert.equal((await all.ana.post('/api/family/review/start')).status, 204)
  return all
}
const all = async (c: Client) => { const { written } = (await c.me()).family; return [...written.mine, ...written.partner] as any[] }
const one = async (c: Client, id: string) => (await all(c)).find(m => m.id === id)
const review = async (c: Client) => (await c.me()).family.review

test('the review begins once both have submitted, and tells the partner', async () => {
  const { ana, ben } = await couple({ submitted: false })
  assert.deepEqual(await answer(await ana.post('/api/family/review/start')), [409, { error: 'waiting' }])
  await ana.post('/api/missions/submit')
  assert.deepEqual(await answer(await ana.post('/api/family/review/start')), [409, { error: 'waiting' }])
  assert.equal((await review(ana)).state, 'before')
  await ben.post('/api/missions/submit')
  for (let i = 0; i < 2; i++) assert.equal((await ana.post('/api/family/review/start')).status, 204)
  assert.equal((await review(ben)).state, 'open')
  assert.equal((await ben.me()).notices.filter((n: any) => n.type === 'started').length, 1)
})

test('nothing on the board can be changed before the review', async () => {
  const { ana, his } = await couple()
  const path = `/api/family/review/missions/${his}`
  for (const r of await Promise.all([
    ana.patch(path, { column: 'must' }), ana.post(`${path}/notes`, { text: 'Hello' }), ana.post('/api/family/review/finish', { skipped: true }),
    ana.post('/api/family/review/confirm', { confirmed: true }), ana.post('/api/family/review/publish'), ana.post('/api/family/review/plan-all'),
  ])) assert.deepEqual(await answer(r), [409, { error: 'before' }])
})

test('once it began, missions cannot be taken back, and both can edit all of them', async () => {
  const { ana, ben, hers } = await reviewing()
  assert.deepEqual(await answer(await ana.post('/api/missions/reopen')), [409, { error: 'reviewing' }])
  assert.equal((await ben.patch(`/api/missions/${hers}`, { title: 'Our own small home' })).status, 204)
  assert.equal((await one(ana, hers)).title, 'Our own small home')
  assert.equal((await ben.post(`/api/missions/${hers}/milestones`)).status, 201)
  // It stays hers: only she can delete it.
  assert.deepEqual(await answer(await ben.del(`/api/missions/${hers}`)), [404, { error: 'not_found' }])
  assert.equal((await ana.del(`/api/missions/${hers}`)).status, 204)
})

test('strangers never reach another family’s board', async () => {
  const { hers } = await reviewing(), other = await reviewing()
  for (const r of [
    await other.ana.patch(`/api/missions/${hers}`, { title: 'x' }), await other.ana.patch(`/api/family/review/missions/${hers}`, { column: 'later' }),
    await other.ana.post(`/api/family/review/missions/${hers}/notes`, { text: 'x' }), await other.ana.post(`/api/family/review/missions/${other.hers}/combine`, { with: hers }),
  ]) assert.deepEqual(await answer(r), [404, { error: 'not_found' }])
  assert.equal((await client(t).post('/api/family/review/start')).status, 401)
})

test('a mission written during the review is on the board at once', async () => {
  const { ana, ben } = await reviewing()
  const id = await add(ben, 'A garden')
  assert.equal((await one(ana, id)).title, 'A garden')
})

test('missions move between columns and keep their order', async () => {
  const { ana, ben, hers, his } = await reviewing()
  assert.deepEqual([(await one(ana, hers)).column, (await one(ana, his)).column], ['must', 'want'])
  assert.equal((await ben.patch(`/api/family/review/missions/${his}`, { column: 'must', before: hers })).status, 204)
  const board = (await all(ana)).sort((a, b) => a.position - b.position)
  assert.deepEqual(board.map(m => [m.id, m.column, m.movedBy]), [[his, 'must', 'husband'], [hers, 'must', null]])
  assert.equal((await ana.patch(`/api/family/review/missions/${his}`, { column: 'nowhere' })).status, 400)
  const activity = (await ana.me()).family.activity
  assert.deepEqual([activity[0].type, activity[0].name, activity[0].params], ['moved', 'Ben', { title: 'See the sea', column: 'must' }])
})

test('both discuss a mission, and nobody else reads it', async () => {
  const { ana, ben, hers, publicId } = await reviewing()
  assert.equal((await ben.post(`/api/family/review/missions/${hers}/notes`, { text: 'SECRET words' })).status, 201)
  assert.deepEqual((await ana.me()).family.talk[hers].map((n: any) => [n.name, n.text]), [['Ben', 'SECRET words']])
  assert.deepEqual((await ana.me()).family.visionDraft.discussion, [])
  assert.doesNotMatch(await (await client(t).get(`/api/families/${publicId}`)).text(), /SECRET/)
})

test('two missions become one shared one', async () => {
  const { ana, ben, hers, his } = await reviewing()
  const value = (await ana.me()).family.values[0].id
  await ben.patch(`/api/missions/${his}`, { valueIds: [value], description: 'With the children' })
  const { id: step } = await (await ben.post(`/api/missions/${his}/milestones`)).json() as any
  await ben.patch(`/api/missions/${his}/milestones/${step}`, { title: 'Book the boat', after: 1 })
  await ben.post(`/api/family/review/missions/${his}/notes`, { text: 'Soon' })
  assert.equal((await ana.post(`/api/family/review/missions/${hers}/combine`, { with: his })).status, 204)
  const [m, ...rest] = await all(ben)
  assert.equal(rest.length, 0)
  assert.deepEqual([m.id, m.shared, m.valueIds, m.startYear, m.years], [hers, true, [value], 2030, 4])
  assert.match(m.description, /See the sea[\s\S]*With the children/)
  // It began a year later, so the milestone keeps its year.
  assert.deepEqual(m.milestones.map((s: any) => [s.title, s.after]), [['Book the boat', 2]])
  assert.equal((await ben.me()).family.talk[hers].length, 1)
  assert.equal((await ana.post(`/api/family/review/missions/${hers}/combine`, { with: hers })).status, 404)
})

test('a mission cannot wait for itself, even through others', async () => {
  const { ana, hers, his } = await reviewing()
  const depend = (id: string, dependsOn: string | null) => ana.patch(`/api/family/review/missions/${id}`, { dependsOn })
  assert.equal((await depend(hers, his)).status, 204)
  assert.deepEqual(await answer(await depend(his, hers)), [409, { error: 'circle' }])
  assert.deepEqual(await answer(await depend(his, his)), [409, { error: 'circle' }])
  assert.equal((await depend(hers, null)).status, 204)
  assert.equal((await depend(his, hers)).status, 204)
})

test('publishing needs both, and any change of the plan asks both again', async () => {
  const { ana, ben, hers, his, publicId } = await reviewing()
  const confirm = (c: Client, confirmed = true) => c.post('/api/family/review/confirm', { confirmed })
  const publish = () => ana.post('/api/family/review/publish')
  assert.deepEqual(await answer(await confirm(ana)), [409, { error: 'reviewing' }])
  assert.equal((await ana.post('/api/family/review/finish', { skipped: false })).status, 204)
  assert.deepEqual(await answer(await confirm(ana)), [409, { error: 'empty' }])
  await ana.patch(`/api/family/review/missions/${hers}`, { planned: true, startYear: 2032 })
  assert.equal((await confirm(ana)).status, 204)
  assert.deepEqual(await answer(await publish()), [409, { error: 'unconfirmed' }])
  assert.equal((await confirm(ben)).status, 204)
  assert.deepEqual((await review(ana)).confirmed, { wife: true, husband: true })
  for (const change of [
    () => ben.patch(`/api/missions/${hers}`, { years: 5 }), () => ben.patch(`/api/family/review/missions/${his}`, { planned: true }),
    () => ben.patch(`/api/family/review/missions/${hers}`, { startYear: 2033 }), () => ben.post(`/api/missions/${hers}/milestones`),
  ]) {
    await Promise.all([confirm(ana), confirm(ben)])
    assert.equal((await change()).ok, true)
    assert.deepEqual((await review(ana)).confirmed, { wife: false, husband: false })
  }
  await ben.patch(`/api/family/review/missions/${his}`, { planned: false })
  await Promise.all([confirm(ana), confirm(ben)])
  assert.equal((await publish()).status, 204)
  const f = await (await client(t).get(`/api/families/${publicId}`)).json() as any
  assert.deepEqual([f.version.number, f.missions.map((m: any) => [m.title, m.by, m.startYear, m.years])], [1, [['Our own home', 'wife', 2033, 5]]])
  assert.deepEqual(await answer(await publish()), [409, { error: 'published' }])
  assert.equal((await review(ben)).changed, false)
  const types = (await ben.me()).notices.map((n: any) => n.type)
  assert.ok(types.includes('confirmed') && types.includes('published'))
})

test('ticks and status go on after publishing, without asking both again', async () => {
  const { ana, ben, hers, publicId } = await reviewing()
  const steps = []
  for (const title of ['One', 'Two']) {
    const { id } = await (await ana.post(`/api/missions/${hers}/milestones`)).json() as any
    await ana.patch(`/api/missions/${hers}/milestones/${id}`, { title })
    steps.push(id)
  }
  await ana.post('/api/family/review/finish', { skipped: true })
  assert.equal((await ana.post('/api/family/review/plan-all')).status, 204)
  assert.ok((await all(ana)).every(m => m.planned))
  await Promise.all([ana, ben].map(c => c.post('/api/family/review/confirm', { confirmed: true })))
  await ana.post('/api/family/review/publish')
  const publicOne = async () => ((await (await client(t).get(`/api/families/${publicId}`)).json()) as any).missions.find((m: any) => m.id === hers)
  for (const [i, status] of ['active', 'done'].entries()) {
    assert.equal((await ben.patch(`/api/missions/${hers}/milestones/${steps[i]}`, { done: true })).status, 204)
    assert.equal((await publicOne()).status, status)
  }
  assert.equal((await ben.patch(`/api/family/review/missions/${hers}`, { status: 'paused' })).status, 204)
  assert.equal((await publicOne()).status, 'paused')
  assert.deepEqual(await review(ana), { state: 'skipped', confirmed: { wife: true, husband: true }, changed: false })
})

test('a milestone cannot be ticked before the review', async () => {
  const { ana, hers } = await couple({ submitted: false })
  const { id } = await (await ana.post(`/api/missions/${hers}/milestones`)).json() as any
  assert.deepEqual(await answer(await ana.patch(`/api/missions/${hers}/milestones/${id}`, { done: true })), [409, { error: 'before' }])
})

test('starting and taking back at the same moment never leaves drafts in a review', async () => {
  const { ana, ben } = await couple()
  for (let i = 0; i < 10; i++) {
    await Promise.all([ana.post('/api/family/review/start'), ben.post('/api/missions/reopen')])
    const { family } = await ben.me()
    assert.ok(family.review.state === 'before' || family.written.mine.every((m: any) => m.submitted), `round ${i}`)
    await t.pool.query(`update family set review_state = 'before'`)
    await ben.post('/api/missions/submit')
  }
})
