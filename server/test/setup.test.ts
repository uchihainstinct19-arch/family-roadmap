import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { seedFamily } from '../seed.ts'
import { client, signInAs, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

async function newFamily() {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  return ana
}
const patch = async (c: ReturnType<typeof client>, body: object) => {
  const r = await c.patch('/api/family', body)
  return r.status === 204 ? 204 : [r.status, await r.json()]
}

test('the family name follows the names until someone edits it', async () => {
  const ana = await newFamily()
  const name = async () => (await ana.me()).family.name
  assert.equal(await patch(ana, { partnerName: ' Ben ' }), 204)
  assert.deepEqual(await name(), { auto: true, names: ['Ana', 'Ben'] })
  assert.equal(await patch(ana, { name: 'Team Ana' }), 204)
  assert.equal(await patch(ana, { myName: 'Anna' }), 204)
  assert.deepEqual(await name(), { auto: false, text: 'Team Ana' })
  assert.equal(await patch(ana, { name: '  ' }), 204)
  assert.deepEqual(await name(), { auto: true, names: ['Anna', 'Ben'] })
  assert.equal(await patch(ana, { partnerName: '' }), 204)
  assert.deepEqual(await name(), { auto: true, names: ['Anna'] })
})

test('description and starting year are kept', async () => {
  const ana = await newFamily()
  assert.equal(await patch(ana, { description: 'Two dogs\nand a garden', startingYear: 2024 }), 204)
  const { family } = await ana.me()
  assert.deepEqual([family.description, family.startingYear], ['Two dogs\nand a garden', 2024])
})

test('one bad field changes nothing', async () => {
  const ana = await newFamily()
  const bad: [string, unknown][] = [
    ['startingYear', 1949], ['startingYear', 2101], ['startingYear', 2024.5], ['startingYear', '2024'], ['startingYear', null],
    ['myName', ' '], ['myName', 'x'.repeat(31)], ['partnerName', 'x'.repeat(31)], ['partnerName', 5],
    ['name', 'x'.repeat(61)], ['name', 'a\nb'], ['description', 'x'.repeat(241)], ['listed', 'yes'],
  ]
  for (const [field, value] of bad) {
    assert.deepEqual(await patch(ana, { description: 'changed', [field]: value }), [400, { error: 'invalid', field }], `${field}: ${value}`)
  }
  assert.deepEqual(await patch(ana, {}), [400, { error: 'invalid', field: 'body' }])
  assert.equal((await ana.me()).family.description, '')
})

test('roles swap until the partner joins', async () => {
  const ana = await newFamily()
  await patch(ana, { partnerName: 'Ben' })
  assert.equal((await ana.post('/api/family/swap-role')).status, 204)
  const { family } = await ana.me()
  assert.deepEqual([family.role, family.members, family.partnerName], ['husband', { wife: null, husband: { name: 'Ana' } }, 'Ben'])

  const { userIds } = await seedFamily(t.pool)
  const wife = await signInAs(t, userIds.wife)
  const r = await wife.post('/api/family/swap-role')
  assert.deepEqual([r.status, await r.json()], [409, { error: 'joined' }])
  assert.equal((await wife.me()).family.role, 'wife')
})

test('a joined partner cannot be renamed by the other', async () => {
  const { userIds } = await seedFamily(t.pool)
  const wife = await signInAs(t, userIds.wife)
  const { members } = (await wife.me()).family
  assert.deepEqual(await patch(wife, { partnerName: 'Tom', description: 'changed' }), [409, { error: 'joined' }])
  assert.equal(await patch(wife, { myName: 'Rini' }), 204)
  const { family } = await wife.me()
  assert.deepEqual(family.members, { wife: { name: 'Rini' }, husband: members.husband })
  assert.equal(family.description, 'PRIVATE-description')
})

test('people without a family cannot reach family routes', async () => {
  const c = client(t)
  assert.equal((await c.patch('/api/family', { description: 'x' })).status, 401)
  await c.anonymous()
  assert.equal((await c.patch('/api/family', { description: 'x' })).status, 404)
  assert.equal((await c.post('/api/family/swap-role')).status, 404)
})

test('agreement and notes follow the person to their other role', async () => {
  const ana = await newFamily()
  await ana.post('/api/family/values', { name: 'Faith' })
  await ana.patch('/api/family/vision', { statement: 'Our words' })
  await ana.post('/api/family/vision/agreement', { agreed: true, statement: 'Our words' })
  await ana.post('/api/family/vision/notes', { text: 'From Ana' })
  await ana.post('/api/family/swap-role')
  const { visionDraft } = (await ana.me()).family
  assert.deepEqual(visionDraft.agreed, { wife: false, husband: true })
  assert.equal(visionDraft.discussion[0].by, 'husband')
})
