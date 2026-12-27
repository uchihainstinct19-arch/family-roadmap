import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { seedFamily } from '../seed.ts'
import { client, signInAs, testApp, type TestApp } from './helpers.ts'

let t: TestApp
type Client = ReturnType<typeof client>
let wife: Client, husband: Client, publicId: string
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(async () => {
  await t.pool.query('delete from family; delete from "user"; delete from verification')
  const seeded = await seedFamily(t.pool)
  publicId = seeded.publicId
  ;[wife, husband] = [await signInAs(t, seeded.userIds.wife), await signInAs(t, seeded.userIds.husband)]
})

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const answer = async (r: Response) => [r.status, r.status === 204 ? null : await r.json()]
const patch = async (c: Client, body: object) => answer(await c.patch('/api/family/vision', body))
const draft = async (c: Client = wife) => (await c.me()).family.visionDraft
const agree = async (c: Client, statement: string, agreed = true) => answer(await c.post('/api/family/vision/agreement', { agreed, statement }))

test('the vision waits for the first value', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  const locked = [409, { error: 'locked' }]
  assert.deepEqual(await patch(ana, { title: 'x' }), locked)
  assert.deepEqual(await agree(ana, ''), locked)
  assert.deepEqual(await answer(await ana.post('/api/family/vision/notes', { text: 'x' })), locked)
  assert.deepEqual(await answer(await ana.put('/api/family/vision/image', PNG)), locked)
  await ana.post('/api/family/values', { name: 'Faith' })
  assert.deepEqual(await patch(ana, { title: 'x' }), [204, null])
  assert.equal((await draft(ana)).title, 'x')
})

test('title, statement, horizon and values are kept and public', async () => {
  const ids = (await wife.me()).family.values.slice(0, 2).map((v: any) => v.id)
  assert.deepEqual(await patch(wife, { title: ' Ours ', statement: 'Grow\ntogether', horizonYear: 2060, valueIds: ids }), [204, null])
  const { vision } = await (await client(t).get(`/api/families/${publicId}`)).json() as any
  assert.deepEqual(vision, { title: 'Ours', statement: 'Grow\ntogether', horizonYear: 2060, valueIds: ids })
  await patch(wife, { horizonYear: null })
  assert.equal((await draft()).horizonYear, null)
})

test('editing the statement clears only the other partner’s agreement', async () => {
  await patch(wife, { statement: 'One' })
  assert.deepEqual([await agree(wife, 'One'), await agree(husband, 'One')], [[204, null], [204, null]])
  assert.deepEqual((await draft()).agreed, { wife: true, husband: true })
  await patch(wife, { title: 'New title', statement: 'One' })
  assert.deepEqual((await draft()).agreed, { wife: true, husband: true }, 'the wording did not change')
  await patch(wife, { statement: 'Two' })
  assert.deepEqual((await draft()).agreed, { wife: true, husband: false })
  await patch(husband, { statement: '' })
  assert.deepEqual((await draft()).agreed, { wife: false, husband: false })
  assert.deepEqual(await agree(husband, ''), [409, { error: 'changed' }], 'there is nothing to agree to')
})

test('nobody agrees to wording they have not seen', async () => {
  await patch(husband, { statement: 'New words' })
  assert.deepEqual(await agree(wife, 'Old words'), [409, { error: 'changed' }])
  assert.equal((await draft()).agreed.wife, false)
  await agree(wife, 'New words')
  assert.deepEqual(await agree(wife, 'New words', false), [204, null])
  assert.equal((await draft()).agreed.wife, false)
})

test('one bad field changes nothing', async () => {
  const before = await draft()
  const theirs = '00000000-0000-4000-8000-000000000000'
  const bad: [string, unknown][] = [
    ['horizonYear', 2151], ['horizonYear', (await wife.me()).family.startingYear - 1], ['horizonYear', '2060'],
    ['title', 'x'.repeat(81)], ['statement', 'x'.repeat(601)], ['skipped', 1], ['valueIds', [theirs]], ['valueIds', ['junk']], ['valueIds', 'x'],
  ]
  for (const [field, value] of bad) assert.deepEqual(await patch(wife, { [field]: value }), [400, { error: 'invalid', field }], `${field}: ${value}`)
  assert.deepEqual(await draft(), before)
})

test('skipping is undone by writing', async () => {
  await patch(wife, { statement: '', skipped: true })
  assert.equal((await draft()).skipped, true)
  await patch(wife, { statement: 'Now we know' })
  assert.equal((await draft()).skipped, false)
})

test('a picture is shown to both partners and to nobody else', async () => {
  assert.deepEqual(await answer(await wife.put('/api/family/vision/image', PNG)), [204, null])
  const { image } = await draft(husband)
  const r = await husband.get(image)
  assert.equal(r.headers.get('content-type'), 'image/png')
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), PNG)
  assert.equal((await client(t).get(image)).status, 401)
  const other = client(t)
  await other.startFamily('Tom', 'husband')
  assert.equal((await other.get(image)).status, 404)
  await wife.put('/api/family/vision/image', PNG)
  assert.notEqual((await draft()).image, image, 'a new picture has a new address')
  assert.equal((await wife.del('/api/family/vision/image')).status, 204)
  assert.equal((await draft()).image, null)
  assert.equal((await wife.get(image)).status, 404)
})

test('only real pictures up to 500 KB are taken', async () => {
  const type = [400, { error: 'invalid', field: 'image' }]
  assert.deepEqual(await answer(await wife.put('/api/family/vision/image', Buffer.from('<script>alert(1)</script>'))), type)
  assert.deepEqual(await answer(await wife.put('/api/family/vision/image', Buffer.alloc(0))), type)
  assert.equal((await wife.put('/api/family/vision/image', Buffer.concat([PNG, Buffer.alloc(500 * 1024)]))).status, 413)
  assert.equal((await wife.put('/api/family/vision/image', Buffer.concat([PNG, Buffer.alloc(300 * 1024)]))).status, 204)
  assert.equal((await wife.patch('/api/family/vision', { title: 'x'.repeat(150_000) })).status, 413, 'everything else keeps the small limit')
})

test('notes carry the author’s current name', async () => {
  assert.equal((await husband.post('/api/family/vision/notes', { text: ' <b>Why?</b> ' })).status, 201)
  await husband.patch('/api/family', { myName: 'Adi' })
  assert.equal((await wife.post('/api/family/vision/notes', { text: 'Because' })).status, 201)
  const { discussion } = await draft()
  assert.deepEqual(discussion.map((n: any) => [n.by, n.name, n.text])[0], ['husband', 'Adi', '<b>Why?</b>'])
  assert.equal(discussion.length, 2)
  for (const text of ['', ' ', 'x'.repeat(601)]) assert.deepEqual(await answer(await wife.post('/api/family/vision/notes', { text })), [400, { error: 'invalid', field: 'text' }])
})

test('pasted characters nobody can see are left out, and the wording can still be agreed to', async () => {
  const pasted = 'With \u2068Ben\u2069 we\u000bgrow\u0000'
  assert.deepEqual(await patch(wife, { statement: pasted }), [204, null])
  assert.equal((await draft()).statement, 'With Ben we\ngrow')
  assert.deepEqual(await agree(wife, pasted), [204, null])
  assert.equal((await draft()).agreed.wife, true)
})
