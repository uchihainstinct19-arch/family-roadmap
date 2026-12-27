import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { exampleFamilies } from '../../shared/examples.ts'
import { seedFamily } from '../seed.ts'
import { client, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

async function copyOf(from: unknown, extra: object = {}) {
  const c = client(t)
  await c.anonymous()
  const r = await c.post('/api/families', { name: 'Ana', role: 'wife', from, ...extra })
  return { c, status: r.status, body: await r.json() as any }
}

test('a copy brings values, vision and missions, as a new start', async () => {
  const { publicId } = await seedFamily(t.pool)
  await t.pool.query('update family set starting_year = 2020')
  const source = await (await client(t).get(`/api/families/${publicId}`)).json() as any
  const { c, status } = await copyOf(publicId)
  assert.equal(status, 201)
  const { family } = await c.me()
  const shift = family.startingYear - 2020
  assert.deepEqual(family.values.map((v: any) => [v.name, v.quadrant]), source.values.map((v: any) => [v.name, v.quadrant]))
  assert.deepEqual([family.vision.title, family.vision.statement], [source.vision.title, source.vision.statement])
  assert.equal(family.vision.horizonYear, source.vision.horizonYear + shift)
  const names = (f: any) => f.vision.valueIds.map((id: string) => f.values.find((v: any) => v.id === id).name)
  assert.deepEqual(names(family), names(source))
  assert.ok(family.values.every((v: any) => !source.values.some((s: any) => s.id === v.id)))
  assert.deepEqual(family.visionDraft.agreed, { wife: false, husband: false })
  assert.deepEqual(family.name, { auto: true, names: ['Ana'] })

  const { rows } = await t.pool.query(
    `select m.*, u."isAnonymous" as mine, (select count(*)::int from mission_value where mission_id = m.id) as vals,
       (select count(*)::int from mission_milestone where mission_id = m.id) as steps, (select bool_or(done) from mission_milestone where mission_id = m.id) as any_done
     from mission m join "user" u on u.id = m.owner_user_id where u."isAnonymous" order by position`)
  assert.deepEqual(rows.map(m => [m.title, m.start_year, m.years, m.classification, m.vals, m.steps]),
    source.missions.map((m: any) => [m.title, m.startYear + shift, m.years, m.flag, m.valueIds.length, m.milestones.length]))
  // Private drafts, and nothing done yet.
  assert.ok(rows.every(m => m.submitted_at === null && !m.planned && m.status === 'planned' && !m.any_done))
  assert.deepEqual(family.missions, [])
  assert.equal(family.version, null)
})

test('nothing private comes along', async () => {
  const { publicId } = await seedFamily(t.pool)
  await t.pool.query(`update family_value set note = 'SECRET'; update family set description = 'SECRET', pending_partner_name = 'SECRET'`)
  await t.pool.query(`update mission set title = 'SECRET' where id = (select id from mission order by id limit 1)`)
  await t.pool.query(`insert into mission (owner_user_id, family_id, title, start_year) select user_id, family_id, 'SECRET', 2027 from family_member limit 1`)
  const { c } = await copyOf(publicId)
  assert.doesNotMatch(JSON.stringify(await c.me()), /SECRET/)
  const { rows } = await t.pool.query(`select m.title from mission m join "user" u on u.id = m.owner_user_id where u."isAnonymous"`)
  assert.ok(rows.length > 0 && rows.every(m => m.title !== 'SECRET'))
})

test('an example can be copied, in the reader’s language', async () => {
  const { c, status } = await copyOf('example-santoso', { language: 'id' })
  assert.equal(status, 201)
  const example = exampleFamilies((_, id) => id).find(f => f.id === 'example-santoso')!
  const { family } = await c.me()
  assert.equal(family.vision.statement, example.vision!.statement)
  assert.deepEqual(family.values.map((v: any) => v.presetKey), example.values.map(v => v.presetKey))
  assert.equal((await t.pool.query('select * from mission')).rowCount, example.missions.length)
})

test('a hidden, unknown or damaged source starts nothing', async () => {
  const { publicId } = await seedFamily(t.pool)
  await t.pool.query('update family set listed_in_gallery = false')
  for (const from of [publicId, 'aaaaaaaaaa', 'example-nobody', '', 7, {}]) {
    const { c, status, body } = await copyOf(from)
    assert.deepEqual([status, body], [404, { error: 'source_gone' }], String(from))
    assert.equal((await c.me()).family, null)
  }
})

test('without examples in the gallery, none can be copied', async () => {
  const bare = await testApp({ SHOW_EXAMPLES: 'false' })
  try {
    const c = client(bare)
    await c.anonymous()
    assert.equal((await c.post('/api/families', { name: 'Ana', role: 'wife', from: 'example-santoso' })).status, 404)
  } finally {
    await bare.close()
  }
})
