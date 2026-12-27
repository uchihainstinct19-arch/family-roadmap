import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { seedFamily } from '../seed.ts'
import { client, signInAs, testApp, type TestApp } from './helpers.ts'

let t: TestApp
let ana: ReturnType<typeof client>
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(async () => {
  await t.pool.query('delete from family; delete from "user"; delete from verification')
  ana = client(t)
  await ana.startFamily('Ana', 'wife')
})

const add = async (name: string) => (await (await ana.post('/api/family/values', { name })).json() as any).id as string
const values = async () => (await ana.me()).family.values as { id: string; presetKey: string | null; name: string; quadrant: string | null }[]
const answer = async (r: Response) => [r.status, r.status === 204 ? null : await r.json()]
const change = async (id: string, body: object) => answer(await ana.patch(`/api/family/values/${id}`, body))

test('a preset typed in Indonesian is the preset', async () => {
  const id = await add(' iman ')
  assert.deepEqual(await values(), [{ id, presetKey: 'faith', name: 'Faith', quadrant: null }])
  for (const again of ['Faith', 'IMAN']) assert.deepEqual(await answer(await ana.post('/api/family/values', { name: again })), [409, { error: 'duplicate' }])
  await add('Musik')
  assert.deepEqual(await answer(await ana.post('/api/family/values', { name: 'musik' })), [409, { error: 'duplicate' }])
})

test('a value moves to a square and an order', async () => {
  const [a, b, c] = [await add('a'), await add('b'), await add('c')]
  const order = async () => (await values()).map(v => v.name + (v.quadrant ?? '-')).join(' ')
  assert.equal(await order(), 'a- b- c-')
  for (const id of [a, b]) assert.deepEqual(await change(id, { quadrant: 'do' }), [204, null])
  assert.deepEqual(await change(c, { quadrant: 'do', before: a }), [204, null])
  assert.equal(await order(), 'cdo ado bdo')
  await change(c, { quadrant: 'do', before: null })
  assert.equal(await order(), 'ado bdo cdo')
  await change(b, { quadrant: null })
  assert.equal(await order(), 'ado cdo b-')
  await change(a, { quadrant: 'plan', before: a })
  assert.equal((await values()).length, 3)
})

test('why it matters is kept', async () => {
  const id = await add('Musik')
  assert.deepEqual(await change(id, { note: ' We sing\ntogether ' }), [204, null])
  assert.equal((await ana.me()).family.notes[id], 'We sing\ntogether')
  assert.deepEqual(await change(id, { note: 'x'.repeat(241) }), [400, { error: 'invalid', field: 'note' }])
})

test('two values added at once keep both and their order', async () => {
  await Promise.all(['a', 'b', 'c', 'd'].map(add))
  const { rows } = await t.pool.query('select position from family_value order by position')
  assert.deepEqual(rows.map(r => r.position), [0, 1, 2, 3])
  assert.deepEqual((await Promise.all(['Same', 'same'].map(name => ana.post('/api/family/values', { name })))).map(r => r.status).sort(), [201, 409])
})

test('another family’s value cannot be touched', async () => {
  const mine = await add('Musik')
  const { userIds } = await seedFamily(t.pool)
  const theirs = (await (await signInAs(t, userIds.wife)).me()).family.values[0].id
  const before = (await t.pool.query('select * from family_value order by id')).rows
  assert.deepEqual(await change(theirs, { note: 'x' }), [404, { error: 'not_found' }])
  assert.deepEqual(await change(theirs, { quadrant: 'later' }), [404, { error: 'not_found' }])
  assert.deepEqual(await answer(await ana.del(`/api/family/values/${theirs}`)), [404, { error: 'not_found' }])
  assert.deepEqual(await change(mine, { quadrant: null, before: theirs }), [404, { error: 'not_found' }])
  assert.deepEqual(await change('junk', { note: 'x' }), [404, { error: 'not_found' }])
  assert.deepEqual((await t.pool.query('select * from family_value order by id')).rows, before)
})

test('removing a value takes it out of the vision', async () => {
  const [a, b] = [await add('a'), await add('b')]
  await t.pool.query('insert into family_vision (family_id, value_ids) select id, $1 from family', [[a, b]])
  assert.equal((await ana.del(`/api/family/values/${a}`)).status, 204)
  assert.deepEqual((await values()).map(v => v.id), [b])
  assert.deepEqual((await t.pool.query('select value_ids from family_vision')).rows[0].value_ids, [b])
})

test('names are 1 to 40 characters and 30 values fit', async () => {
  for (const name of ['', '  ', 'x'.repeat(41), 5, 'a\nb']) assert.deepEqual(await answer(await ana.post('/api/family/values', { name })), [400, { error: 'invalid', field: 'name' }])
  assert.deepEqual(await change(await add('v0'), { quadrant: 'soon' }), [400, { error: 'invalid', field: 'quadrant' }])
  assert.deepEqual(await change((await values())[0].id, {}), [400, { error: 'invalid', field: 'body' }])
  for (let i = 1; i < 30; i++) await add(`v${i}`)
  assert.deepEqual(await answer(await ana.post('/api/family/values', { name: 'one more' })), [409, { error: 'full' }])
})
